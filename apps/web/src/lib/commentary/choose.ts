import type { Random } from '@soccer-cards/game';

/** The part of a schema `CommentaryLine` the choice reads (the web app has no schema dependency yet). */
export interface CommentaryLine {
	readonly id: string;
	readonly speaker: string;
	readonly event: string;
	readonly level?: string | undefined;
	readonly tags?: readonly string[] | undefined;
}

/** The part of the commentary list the choice reads. */
export interface CommentaryList {
	readonly lines: readonly CommentaryLine[];
}

/** The score of a match, from the child's side. */
interface Score {
	readonly child: number;
	readonly ai: number;
}

/** One moment to comment on: the event, the minute, the score around it and who it was for. */
export interface Call {
	readonly event: string;
	readonly minute: number;
	readonly before: Score;
	readonly after: Score;
	readonly side: 'child' | 'ai';
	readonly deciding: boolean;
}

/** What has been said so far, and how many saves or misses each side has had in a row. */
export interface Memory {
	readonly said: readonly string[];
	readonly misses: Score;
}

/** The lines for one call. The second commentator may say nothing. */
export interface Chosen {
	readonly lead: CommentaryLine | undefined;
	readonly second: CommentaryLine | undefined;
	readonly memory: Memory;
}

type Chooser = Pick<Random, 'chance' | 'nextInt'>;

const LEVELS = ['calm', 'building', 'huge'] as const;
type Level = (typeof LEVELS)[number];
const TAG_ORDER = ['equaliser', 'late-goal', 'first-goal', 'second-miss', 'big-lead', 'any'];

const REPEAT_GAP = 6;
const MEMORY_LIMIT = 100;
const SECOND_CHANCE = 1 / 3;
const MISSES = ['save', 'wide', 'pk-save', 'pk-miss'];
const GOALS = ['goal', 'pk-goal'];
const KICKS = ['pk-goal', ...MISSES.slice(2)];
const BIG_LEAD_GOALS = 3;
const LATE_MINUTE = 80;

const gap = (score: Score): number => Math.abs(score.child - score.ai);
const lead = (score: Score, side: Call['side']): number =>
	side === 'child' ? score.child - score.ai : score.ai - score.child;

function levelOf(call: Call): Level {
	const { event, minute, before, after, side, deciding } = call;
	const close = gap(after) <= 1;
	const turned = lead(before, side) <= 0 && lead(after, side) >= 0;
	const huge: Record<string, boolean> = {
		fulltime: after.child > after.ai,
		goal: (minute >= 80 && close) || (minute >= 70 && turned),
		save: minute >= 80 && close,
		wide: minute >= 80 && close
	};
	if (huge[event] ?? (KICKS.includes(event) && deciding)) return 'huge';
	const building = event === 'fulltime' ? after.child === after.ai : KICKS.includes(event);
	return building || (minute >= 45 && close) ? 'building' : 'calm';
}

const FITS: Record<string, (call: Call, memory: Memory) => boolean> = {
	equaliser: ({ before, after, event }) =>
		GOALS.includes(event) && before.child !== before.ai && after.child === after.ai,
	'late-goal': ({ event, minute }) => GOALS.includes(event) && minute >= LATE_MINUTE,
	'first-goal': ({ event, before }) => GOALS.includes(event) && before.child + before.ai === 0,
	'second-miss': ({ event, side }, memory) => MISSES.includes(event) && memory.misses[side] === 1,
	'big-lead': ({ after }) => after.child - after.ai >= BIG_LEAD_GOALS,
	any: () => true
};

/** Picks from lines not said lately, or the one said longest ago when all were. */
function pick(pool: readonly CommentaryLine[], memory: Memory, random: Chooser) {
	const fresh = pool.filter((line) => !memory.said.slice(-REPEAT_GAP).includes(line.id));
	if (fresh.length > 0) return fresh[random.nextInt(0, fresh.length - 1)];
	const age = (line: CommentaryLine): number => memory.said.lastIndexOf(line.id);
	return pool.reduce<CommentaryLine | undefined>(
		(oldest, line) => (oldest && age(oldest) <= age(line) ? oldest : line),
		undefined
	);
}

function chooseLead(lines: readonly CommentaryLine[], call: Call, memory: Memory, random: Chooser) {
	const wanted = LEVELS.indexOf(levelOf(call));
	const order = [...LEVELS.slice(0, wanted + 1).reverse(), ...LEVELS.slice(wanted + 1)];
	const pools = order.map((level) => lines.filter((line) => line.level === level));
	return pick(pools.find((pool) => pool.length > 0) ?? [], memory, random);
}

function chooseSecond(
	lines: readonly CommentaryLine[],
	call: Call,
	memory: Memory,
	random: Chooser
) {
	if (!['goal', 'fulltime'].includes(call.event) && !random.chance(SECOND_CHANCE)) return undefined;
	const recent = memory.said.slice(-REPEAT_GAP);
	const pools = TAG_ORDER.filter((tag) => FITS[tag]?.(call, memory) === true).map((tag) =>
		lines.filter((line) => line.tags?.includes(tag) === true)
	);
	const fresh = pools.find((pool) => pool.some((line) => !recent.includes(line.id)));
	return pick(fresh ?? pools.flat(), memory, random);
}

function remember(
	memory: Memory,
	call: Call,
	said: readonly (CommentaryLine | undefined)[]
): Memory {
	const { event, side } = call;
	const run = GOALS.includes(event) ? 0 : memory.misses[side] + (MISSES.includes(event) ? 1 : 0);
	return {
		said: [...memory.said, ...said.flatMap((line) => (line ? [line.id] : []))].slice(-MEMORY_LIMIT),
		misses: { ...memory.misses, [side]: run }
	};
}

/** Chooses the lead's line, and the second's line or nothing, for one call. Memory is never changed. */
export function chooseLines(
	list: CommentaryList,
	call: Call,
	memory: Memory,
	random: Chooser
): Chosen {
	const ofEvent = (speaker: string): CommentaryLine[] =>
		list.lines.filter((line) => line.speaker === speaker && line.event === call.event);
	const first = chooseLead(ofEvent('lead'), call, memory, random);
	const heard = { ...memory, said: [...memory.said, ...(first ? [first.id] : [])] };
	const second = chooseSecond(ofEvent('second'), call, heard, random);
	return { lead: first, second, memory: remember(memory, call, [first, second]) };
}
