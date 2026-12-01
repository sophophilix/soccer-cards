import type { Random } from '@soccer-cards/game';

/**
 * The part of a commentary line the choice reads. The schema package's `CommentaryLine` fits it.
 * The web app does not depend on the schema package yet, so the shape is written here.
 */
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
export interface Score {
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
	/** True for the kick that settles a shoot-out. */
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

/** The part of the generator the choice needs. */
type Chooser = Pick<Random, 'chance' | 'nextInt'>;

type Level = 'calm' | 'building' | 'huge';

const LEVELS: readonly Level[] = ['calm', 'building', 'huge'];
const TAG_ORDER = [
	'equaliser',
	'late-goal',
	'first-goal',
	'second-miss',
	'big-lead',
	'any'
] as const;
type Tag = (typeof TAG_ORDER)[number];

const REPEAT_GAP = 6;
const MEMORY_LIMIT = 100;
const SECOND_CHANCE = 1 / 3;
const SECOND_ALWAYS_EVENTS: readonly string[] = ['goal', 'fulltime'];
const MISS_EVENTS: readonly string[] = ['save', 'wide', 'pk-save', 'pk-miss'];
const GOAL_EVENTS: readonly string[] = ['goal', 'pk-goal'];
const SHOOT_OUT_EVENTS: readonly string[] = ['pk-goal', 'pk-save', 'pk-miss'];
const BUILDING_FROM_MINUTE = 45;
const HUGE_CLOSE_FROM_MINUTE = 80;
const HUGE_TURN_FROM_MINUTE = 70;
const LATE_GOAL_MINUTE = 80;
const BIG_LEAD_GOALS = 3;
const CLOSE_GAP = 1;

const gap = (score: Score): number => Math.abs(score.child - score.ai);
const total = (score: Score): number => score.child + score.ai;

function isHuge(call: Call): boolean {
	const { event, minute, before, after, side } = call;
	if (event === 'fulltime') return after.child > after.ai;
	if (SHOOT_OUT_EVENTS.includes(event)) return call.deciding;
	const close = gap(after) <= CLOSE_GAP;
	if (
		minute >= HUGE_CLOSE_FROM_MINUTE &&
		close &&
		(event === 'goal' || MISS_EVENTS.includes(event))
	) {
		return true;
	}
	const own = (score: Score): number => score[side] - score[side === 'child' ? 'ai' : 'child'];
	return event === 'goal' && minute >= HUGE_TURN_FROM_MINUTE && own(before) <= 0 && own(after) >= 0;
}

function isBuilding(call: Call): boolean {
	if (SHOOT_OUT_EVENTS.includes(call.event)) return true;
	if (call.event === 'fulltime' && call.after.child === call.after.ai) return true;
	return call.minute >= BUILDING_FROM_MINUTE && gap(call.after) <= CLOSE_GAP;
}

function levelOf(call: Call): Level {
	if (isHuge(call)) return 'huge';
	return isBuilding(call) ? 'building' : 'calm';
}

function fits(tag: Tag, call: Call, memory: Memory): boolean {
	const { event, before, after, side, minute } = call;
	const isGoal = GOAL_EVENTS.includes(event);
	switch (tag) {
		case 'equaliser':
			return isGoal && before.child !== before.ai && after.child === after.ai;
		case 'late-goal':
			return isGoal && minute >= LATE_GOAL_MINUTE;
		case 'first-goal':
			return isGoal && total(before) === 0;
		case 'second-miss':
			return MISS_EVENTS.includes(event) && memory.misses[side] === 1;
		case 'big-lead':
			return after.child - after.ai >= BIG_LEAD_GOALS;
		case 'any':
			return true;
		default: {
			const unreachable: never = tag;
			return unreachable;
		}
	}
}

/** Picks from lines that were not said lately, or the one said longest ago when all were. */
function pick(
	pool: readonly CommentaryLine[],
	memory: Memory,
	random: Chooser
): CommentaryLine | undefined {
	if (pool.length === 0) return undefined;
	const recent = memory.said.slice(-REPEAT_GAP);
	const fresh = pool.filter((line) => !recent.includes(line.id));
	if (fresh.length > 0) return fresh[random.nextInt(0, fresh.length - 1)];
	const age = (line: CommentaryLine): number => memory.said.lastIndexOf(line.id);
	return pool.reduce((oldest, line) => (age(line) < age(oldest) ? line : oldest));
}

function chooseLead(
	lines: readonly CommentaryLine[],
	call: Call,
	memory: Memory,
	random: Chooser
): CommentaryLine | undefined {
	const leads = lines.filter((line) => line.speaker === 'lead' && line.event === call.event);
	const wanted = LEVELS.indexOf(levelOf(call));
	const order = [...LEVELS.slice(0, wanted + 1).reverse(), ...LEVELS.slice(wanted + 1)];
	for (const level of order) {
		const chosen = pick(
			leads.filter((line) => line.level === level),
			memory,
			random
		);
		if (chosen) return chosen;
	}
	return undefined;
}

function chooseSecond(
	lines: readonly CommentaryLine[],
	call: Call,
	memory: Memory,
	random: Chooser
): CommentaryLine | undefined {
	if (!SECOND_ALWAYS_EVENTS.includes(call.event) && !random.chance(SECOND_CHANCE)) return undefined;
	const seconds = lines.filter((line) => line.speaker === 'second' && line.event === call.event);
	const recent = memory.said.slice(-REPEAT_GAP);
	const fitting = TAG_ORDER.filter((tag) => fits(tag, call, memory));
	const withTag = (tag: Tag): CommentaryLine[] =>
		seconds.filter((line) => line.tags?.includes(tag) === true);
	for (const tag of fitting) {
		const fresh = withTag(tag).filter((line) => !recent.includes(line.id));
		if (fresh.length > 0) return pick(fresh, memory, random);
	}
	return pick(
		fitting.flatMap((tag) => withTag(tag)),
		memory,
		random
	);
}

function remember(
	memory: Memory,
	call: Call,
	said: readonly (CommentaryLine | undefined)[]
): Memory {
	const ids = said.flatMap((line) => (line ? [line.id] : []));
	const { event, side } = call;
	let own = memory.misses[side];
	if (GOAL_EVENTS.includes(event)) own = 0;
	else if (MISS_EVENTS.includes(event)) own += 1;
	return {
		said: [...memory.said, ...ids].slice(-MEMORY_LIMIT),
		misses: side === 'child' ? { ...memory.misses, child: own } : { ...memory.misses, ai: own }
	};
}

/** Chooses the lead's line, and the second's line or nothing, for one call. Memory is never changed. */
export function chooseLines(
	list: CommentaryList,
	call: Call,
	memory: Memory,
	random: Chooser
): Chosen {
	const lead = chooseLead(list.lines, call, memory, random);
	const second = chooseSecond(
		list.lines,
		call,
		{ ...memory, said: [...memory.said, ...(lead ? [lead.id] : [])] },
		random
	);
	return { lead, second, memory: remember(memory, call, [lead, second]) };
}
