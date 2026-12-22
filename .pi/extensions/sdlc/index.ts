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
 *   tool_result write|edit     -> PostToolUse     format and lint the file just written
 *   tool_result subagent       -> SubagentStop    verify implementers, review-check reviewers
 *
 * The kit root is found by walking up from ctx.cwd until bin/sdlc exists
 * (AGENTS.md as a fallback marker). Outside the kit repository the
 * extension stays silent.
 *
 * Known gaps against the Claude Code wiring:
 *   - agent_type is unknown for tool calls inside a subagent's pi process
 *     (the subagent tool does not pass it down), so the kit audits those
 *     as "lead".
 *   - A SubagentStop refusal cannot restart a finished subagent process.
 *     The refusal is appended to the tool result so the lead fixes the
 *     worktree or starts the agent again; the kit re-checks on that stop.
 */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import {
	isEditToolResult,
	isToolCallEventType,
	isWriteToolResult,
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

/** Resolve the worktree cwd a subagent tool call ran in, mirroring the subagent tool's own resolution. */
function subagentCwds(
	input: Record<string, unknown>,
	fallbackCwd: string
): { agent: unknown; cwd: string }[] {
	const entries: { agent: unknown; cwd?: unknown }[] = [];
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

	pi.on('tool_call', async (event, ctx) => {
		const root = findKitRoot(ctx.cwd);
		if (root === null) return undefined;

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
		} else {
			return undefined;
		}

		const result = await runKitHook(
			root,
			{ hook_event_name: 'PreToolUse', tool_name: sdlcTool, tool_input: toolInput, cwd: ctx.cwd },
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
				{
					hook_event_name: 'PostToolUse',
					tool_name: event.toolName === 'write' ? 'Write' : 'Edit',
					tool_input: { file_path: path },
					cwd: ctx.cwd
				},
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
		const details = event.details as { results?: { agent?: string }[] } | undefined;
		const results = Array.isArray(details?.results) ? details.results : [];
		const ours = results.filter((r) => typeof r.agent === 'string' && KIT_AGENTS.has(r.agent));
		if (ours.length === 0) return undefined;

		const cwds = subagentCwds(event.input, ctx.cwd);
		const run = async (): Promise<string | null> => {
			const refusals: string[] = [];
			for (const result of ours) {
				const agent = result.agent as string;
				const match = cwds.find((entry) => entry.agent === agent);
				const cwd = match?.cwd ?? ctx.cwd;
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
		if (refusal === null) return undefined;
		return {
			content: [
				...event.content,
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
