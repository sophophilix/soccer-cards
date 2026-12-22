/**
 * SDLC kit hook for pi.
 *
 * Ports the Claude Code wiring in .claude/settings.json to pi: session and
 * tool decisions go through `bin/sdlc hook`, the same program Claude Code
 * calls, so both harnesses get the same decisions and one audit trail.
 *
 * Event mapping:
 *   session_start              -> SessionStart    reap stale gate processes; never blocks
 *   tool_call bash|write|edit  -> PreToolUse      exit 2 blocks; an "ask" verdict asks the user
 *   tool_call read|grep|find|ls -> PreToolUse (Read) refuses secret files, as Claude's permissions.deny does
 *   tool_call subagent         -> (isolation)     a worktree for each implementer, like `isolation: worktree`
 *   tool_result write|edit     -> PostToolUse     format and lint the file just written
 *   tool_result subagent       -> SubagentStop    verify implementers, review-check reviewers
 *
 * The kit root is found by walking up from ctx.cwd until bin/sdlc exists
 * (AGENTS.md as a fallback marker). Outside the kit repository the
 * extension stays silent.
 *
 * Inside a subagent's own pi process the agent's name comes from
 * PI_SUBAGENT_NAME, which the subagent tool sets on the child. The kit then
 * holds that agent to its role, as Claude Code's agent_type does. Without
 * it a call is audited as "lead".
 *
 * Known gaps against the Claude Code wiring:
 *   - A SubagentStop refusal cannot restart a finished subagent process.
 *     The refusal is appended to the tool result so the lead fixes the
 *     worktree or starts the agent again; the kit re-checks on that stop.
 */

import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import {
	getAgentDir,
	isEditToolResult,
	isToolCallEventType,
	isWriteToolResult,
	ProjectTrustStore,
	type ExtensionAPI
} from '@earendil-works/pi-coding-agent';

// Mirrors tools/sdlc/sdlc.py. Kept here so the extension can decide which
// subagent results to check without running the whole kit first.
const KIT_AGENTS = new Set([
	'web-implementer',
	'data-implementer',
	'infra-implementer',
	'refactorer',
	'reviewer',
	'security-reviewer'
]);

// The agents whose canonical definition sets `isolation: worktree`.
const WORKTREE_AGENTS = new Set([
	'web-implementer',
	'data-implementer',
	'infra-implementer',
	'refactorer'
]);

// Set by the subagent tool on a child pi process. Only a kit agent's name counts.
const SELF_AGENT = KIT_AGENTS.has(process.env.PI_SUBAGENT_NAME ?? '')
	? (process.env.PI_SUBAGENT_NAME as string)
	: undefined;

function withAgent(event: Record<string, unknown>): Record<string, unknown> {
	return SELF_AGENT === undefined ? event : { ...event, agent_type: SELF_AGENT };
}

// Timeouts match the .claude/settings.json wiring. SubagentStop runs
// `sdlc verify` with gates, which is heavy: it gets a long timeout and the
// abort signal, and it kills the whole process group when it ends.
const TIMEOUT_MS = {
	sessionStart: 30_000,
	preToolUse: 30_000,
	postToolUse: 180_000,
	subagentStop: 1_800_000
} as const;

const OUTPUT_CAP = 512 * 1024;
const KILL_GRACE_MS = 5_000;

interface HookResult {
	code: number | null;
	stdout: string;
	stderr: string;
	timedOut: boolean;
	aborted: boolean;
}

const rootCache = new Map<string, string | null>();

/** Walk up from `start` until a directory holds bin/sdlc (or AGENTS.md). */
function findKitRoot(start: string): string | null {
	const key = resolve(start);
	if (rootCache.has(key)) return rootCache.get(key) ?? null;
	let found: string | null = null;
	let fallback: string | null = null; // an AGENTS.md with no bin/sdlc beside it
	let dir = key;
	for (;;) {
		if (existsSync(join(dir, 'bin', 'sdlc'))) {
			found = dir;
			break;
		}
		if (fallback === null && existsSync(join(dir, 'AGENTS.md'))) fallback = dir;
		const parent = dirname(dir);
		if (parent === dir) break;
		dir = parent;
	}
	const result = found ?? fallback;
	rootCache.set(key, result);
	return result;
}

function killGroup(child: ReturnType<typeof spawn>, signal: NodeJS.Signals): void {
	const pid = child.pid;
	if (pid === undefined) return;
	try {
		process.kill(-pid, signal); // the whole process group; sdlc runs gates in their own groups
	} catch {
		try {
			process.kill(pid, signal);
		} catch {
			// already gone
		}
	}
}

/**
 * Run one `bin/sdlc hook` event. The child gets its own process group so a
 * timeout or an abort (ctx.signal, e.g. Esc) stops the kit and whatever it
 * started, not just the wrapper.
 */
function runKitHook(
	root: string,
	event: Record<string, unknown>,
	options: { timeoutMs: number; signal?: AbortSignal }
): Promise<HookResult> {
	return new Promise((resolvePromise) => {
		const child = spawn(join(root, 'bin', 'sdlc'), ['hook'], {
			cwd: root,
			stdio: ['pipe', 'pipe', 'pipe'],
			detached: true
		});

		let stdout = '';
		let stderr = '';
		let timedOut = false;
		let aborted = false;
		let settled = false;

		const finish = (code: number | null) => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			options.signal?.removeEventListener('abort', onAbort);
			resolvePromise({ code, stdout, stderr, timedOut, aborted });
		};

		const stopChild = (signal: NodeJS.Signals) => {
			killGroup(child, signal);
			setTimeout(() => killGroup(child, 'SIGKILL'), KILL_GRACE_MS).unref();
		};

		const timer = setTimeout(() => {
			timedOut = true;
			stopChild('SIGTERM');
		}, options.timeoutMs);
		timer.unref();

		const onAbort = () => {
			aborted = true;
			stopChild('SIGTERM');
		};
		if (options.signal) {
			if (options.signal.aborted) {
				aborted = true;
				stopChild('SIGTERM');
			} else {
				options.signal.addEventListener('abort', onAbort, { once: true });
			}
		}

		child.stdout.on('data', (chunk: Buffer) => {
			if (stdout.length < OUTPUT_CAP) stdout += chunk.toString('utf8');
		});
		child.stderr.on('data', (chunk: Buffer) => {
			if (stderr.length < OUTPUT_CAP) stderr += chunk.toString('utf8');
		});
		child.on('error', () => finish(null)); // spawn failed; the caller treats this as a hook failure
		child.on('close', (code) => finish(code));

		const payload = JSON.stringify(event);
		// EPIPE means the child died early; stop whatever is left of its group.
		child.stdin.on('error', () => stopChild('SIGTERM'));
		child.stdin.end(payload);
	});
}

function askReason(stdout: string): string | null {
	try {
		const parsed = JSON.parse(stdout) as {
			hookSpecificOutput?: {
				hookEventName?: string;
				permissionDecision?: string;
				permissionDecisionReason?: string;
			};
		};
		const out = parsed.hookSpecificOutput;
		if (out?.hookEventName === 'PreToolUse' && out.permissionDecision === 'ask') {
			return out.permissionDecisionReason ?? 'the SDLC kit asks the tech lead about this call';
		}
	} catch {
		// stdout that is not the ask JSON is not an ask
	}
	return null;
}

/** True when pi would load this folder's project extensions, so the kit runs inside the agent. */
function isTrusted(cwd: string): boolean {
	try {
		return new ProjectTrustStore(getAgentDir()).get(cwd) === true;
	} catch {
		return false;
	}
}

/** A detached worktree of root's HEAD under .claude/worktrees/, where ADR 0012 D4's reaper looks. */
function addWorktree(root: string, agent: string): { path: string } | { error: string } {
	const path = join(root, '.claude', 'worktrees', `pi-${agent}-${randomBytes(4).toString('hex')}`);
	const result = spawnSync('git', ['-C', root, 'worktree', 'add', '--detach', path, 'HEAD'], {
		encoding: 'utf8',
		timeout: 60_000
	});
	if (result.status !== 0)
		return { error: (result.stderr || result.error?.message || 'git failed').trim() };
	return { path };
}

/** Resolve the worktree cwd a subagent tool call ran in, mirroring the subagent tool's own resolution. */
function subagentCwds(
	input: Record<string, unknown>,
	fallbackCwd: string
): { agent: unknown; cwd: string }[] {
	const entries: { agent?: unknown; cwd?: unknown }[] = [];
	const asRecord = (value: unknown): { agent?: unknown; cwd?: unknown } | null =>
		typeof value === 'object' && value !== null
			? (value as { agent?: unknown; cwd?: unknown })
			: null;
	if (Array.isArray(input.tasks)) {
		for (const task of input.tasks) {
			const record = asRecord(task);
			if (record) entries.push(record);
		}
	} else if (Array.isArray(input.chain)) {
		for (const step of input.chain) {
			const record = asRecord(step);
			if (record) entries.push(record);
		}
	} else {
		entries.push({ agent: input.agent, cwd: input.cwd });
	}
	return entries.map((entry) => ({
		agent: entry.agent,
		cwd: resolve(fallbackCwd, typeof entry.cwd === 'string' && entry.cwd ? entry.cwd : '.')
	}));
}

export default function (pi: ExtensionAPI) {
	// SubagentStop checks run one at a time: two verifies in the same
	// worktree at once would race on the kit's own state files.
	let subagentStopQueue: Promise<unknown> = Promise.resolve();

	pi.on('session_start', (_event, ctx) => {
		const root = findKitRoot(ctx.cwd);
		if (root === null) return;
		// Never blocks a session; results only reach the user as a notice.
		void runKitHook(
			root,
			{ hook_event_name: 'SessionStart', cwd: ctx.cwd },
			{ timeoutMs: TIMEOUT_MS.sessionStart }
		).then((result) => {
			if (result.stderr.trim() && ctx.hasUI) {
				ctx.ui.notify('SDLC kit: ' + result.stderr.trim(), 'info');
			}
		});
	});

	// Worktrees made for a subagent call, by tool call id, reported with its result.
	const madeWorktrees = new Map<string, string[]>();
	// Where each kit agent of a subagent call runs, as decided above, for its SubagentStop check.
	const subagentRuns = new Map<string, { agent: string; cwd: string }[]>();

	pi.on('tool_call', async (event, ctx) => {
		const root = findKitRoot(ctx.cwd);
		if (root === null) return undefined;

		if (event.toolName === 'subagent') {
			const input = event.input as Record<string, unknown>;
			const steps: Record<string, unknown>[] = Array.isArray(input.tasks)
				? (input.tasks as Record<string, unknown>[])
				: Array.isArray(input.chain)
					? (input.chain as Record<string, unknown>[])
					: [input];
			const made: string[] = [];
			const ran: { agent: string; cwd: string }[] = [];
			for (const step of steps) {
				if (typeof step !== 'object' || step === null || typeof step.agent !== 'string') continue;
				if (!KIT_AGENTS.has(step.agent)) continue;
				const own = typeof step.cwd === 'string' && step.cwd ? step.cwd : undefined;
				const target = resolve(ctx.cwd, own ?? '.');
				if (WORKTREE_AGENTS.has(step.agent) && relative(root, target) === '') {
					const worktree = addWorktree(root, step.agent);
					if ('error' in worktree) {
						return {
							block: true,
							reason: `SDLC kit: could not make a worktree for ${step.agent}: ${worktree.error}`
						};
					}
					step.cwd = worktree.path;
					made.push(`${step.agent}: ${worktree.path}`);
				}
				const runsIn = typeof step.cwd === 'string' ? resolve(ctx.cwd, step.cwd) : target;
				ran.push({ agent: step.agent, cwd: runsIn });
				if (!isTrusted(runsIn)) {
					return {
						block: true,
						reason:
							`SDLC kit: pi does not trust ${runsIn}, so the kit would not load inside ${step.agent}. ` +
							'Start the agent in a worktree under this repository, or ask the tech lead to trust the folder with /trust.'
					};
				}
			}
			if (made.length > 0) madeWorktrees.set(event.toolCallId, made);
			if (ran.length > 0) subagentRuns.set(event.toolCallId, ran);
			return undefined;
		}

		let sdlcTool: string;
		let toolInput: Record<string, unknown>;
		if (isToolCallEventType('bash', event)) {
			sdlcTool = 'Bash';
			toolInput = { command: event.input.command };
		} else if (isToolCallEventType('write', event)) {
			sdlcTool = 'Write';
			toolInput = { file_path: event.input.path };
		} else if (isToolCallEventType('edit', event)) {
			sdlcTool = 'Edit';
			toolInput = { file_path: event.input.path };
		} else if (isToolCallEventType('read', event)) {
			sdlcTool = 'Read';
			toolInput = { file_path: event.input.path };
		} else if (
			isToolCallEventType('grep', event) ||
			isToolCallEventType('find', event) ||
			isToolCallEventType('ls', event)
		) {
			const path = (event.input as { path?: unknown }).path;
			if (typeof path !== 'string' || !path) return undefined;
			sdlcTool = 'Read';
			toolInput = { file_path: path };
		} else {
			return undefined;
		}

		const result = await runKitHook(
			root,
			withAgent({
				hook_event_name: 'PreToolUse',
				tool_name: sdlcTool,
				tool_input: toolInput,
				cwd: ctx.cwd
			}),
			{ timeoutMs: TIMEOUT_MS.preToolUse, signal: ctx.signal }
		);
		if (result.aborted) return undefined; // Esc is already cancelling the call

		if (result.code === 2) {
			return { block: true, reason: result.stderr.trim() || 'Refused by the SDLC kit' };
		}
		if (result.code === 0) {
			const reason = askReason(result.stdout);
			if (reason === null) return undefined;
			if (ctx.hasUI) {
				const allow = await ctx.ui.confirm('SDLC kit asks the tech lead', reason);
				if (allow) return undefined;
				return { block: true, reason: 'the tech lead declined: ' + reason };
			}
			// No UI to ask through. A gate fails closed, not open.
			return { block: true, reason: reason + ' (no UI to ask through; blocked)' };
		}
		// A broken check refuses (ADR 0004 D6), matching onFailure: block in the Claude wiring.
		const detail = result.timedOut
			? 'the hook ran out of time'
			: result.code === null
				? 'the hook could not start (is bin/sdlc executable?)'
				: `the hook exited with code ${result.code}`;
		return {
			block: true,
			reason: `SDLC kit: ${detail}. ${result.stderr.trim()}`.trim() + ' Tell the tech lead.'
		};
	});

	pi.on('tool_result', async (event, ctx) => {
		const root = findKitRoot(ctx.cwd);
		if (root === null) return undefined;

		if (isWriteToolResult(event) || isEditToolResult(event)) {
			const path = typeof event.input.path === 'string' ? event.input.path : null;
			if (path === null) return undefined;
			const result = await runKitHook(
				root,
				withAgent({
					hook_event_name: 'PostToolUse',
					tool_name: event.toolName === 'write' ? 'Write' : 'Edit',
					tool_input: { file_path: path },
					cwd: ctx.cwd
				}),
				{ timeoutMs: TIMEOUT_MS.postToolUse, signal: ctx.signal }
			);
			if (result.code === 2 && result.stderr.trim()) {
				// The file is saved; show the format or lint failures to the model, as the Claude wiring does.
				return { content: [...event.content, { type: 'text', text: result.stderr.trim() }] };
			}
			if (result.code !== 0 && result.code !== null && ctx.hasUI) {
				ctx.ui.notify(
					'SDLC kit: the format hook failed: ' + (result.stderr.trim() || `code ${result.code}`),
					'warning'
				);
			}
			return undefined;
		}

		if (event.toolName !== 'subagent') return undefined;
		const made = madeWorktrees.get(event.toolCallId) ?? [];
		madeWorktrees.delete(event.toolCallId);
		const worktreeNote: { type: 'text'; text: string }[] =
			made.length > 0
				? [
						{
							type: 'text',
							text:
								'SDLC kit: worktrees made for this call (remove each with `git worktree remove` after its pull request merges):\n' +
								made.join('\n')
						}
					]
				: [];
		const details = event.details as { results?: { agent?: string }[] } | undefined;
		const results = Array.isArray(details?.results) ? details.results : [];
		const ours = results.filter((r) => typeof r.agent === 'string' && KIT_AGENTS.has(r.agent));
		if (ours.length === 0)
			return worktreeNote.length > 0 ? { content: [...event.content, ...worktreeNote] } : undefined;

		const cwds = subagentRuns.get(event.toolCallId) ?? subagentCwds(event.input, ctx.cwd);
		subagentRuns.delete(event.toolCallId);
		const run = async (): Promise<string | null> => {
			const refusals: string[] = [];
			for (const result of ours) {
				const agent = result.agent as string;
				// Take each match once, so two runs of one agent are checked in their own worktrees.
				const index = cwds.findIndex((entry) => entry.agent === agent);
				const cwd = index >= 0 ? cwds.splice(index, 1)[0].cwd : ctx.cwd;
				if (ctx.hasUI)
					ctx.ui.setStatus('sdlc', `SubagentStop: the kit is checking ${agent}'s work`);
				const hook = await runKitHook(
					root,
					{ hook_event_name: 'SubagentStop', agent_type: agent, cwd, stop_hook_active: false },
					{ timeoutMs: TIMEOUT_MS.subagentStop, signal: ctx.signal }
				);
				if (ctx.hasUI) ctx.ui.setStatus('sdlc', undefined);
				if (hook.code === 2) {
					refusals.push(`[${agent}]\n${hook.stderr.trim()}`);
				} else if (hook.timedOut || hook.aborted) {
					refusals.push(
						`[${agent}] the kit's check ${hook.timedOut ? 'ran out of time' : 'was aborted'}; the work is not verified.`
					);
				}
			}
			return refusals.length > 0 ? refusals.join('\n\n') : null;
		};

		const checked = subagentStopQueue.then(run, run);
		subagentStopQueue = checked.catch(() => undefined);
		const refusal = await checked;
		if (refusal === null)
			return worktreeNote.length > 0 ? { content: [...event.content, ...worktreeNote] } : undefined;
		return {
			content: [
				...event.content,
				...worktreeNote,
				{
					type: 'text',
					text:
						"SDLC kit: this agent's work was refused. The agent's process has ended; the kit could not restart it.\n" +
						'Fix the failures in the worktree or start the agent again — the kit checks the next stop.\n' +
						'Do not merge this task.\n\n' +
						refusal
				}
			]
		};
	});
}
