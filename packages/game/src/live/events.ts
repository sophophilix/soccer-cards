import type { LiveMatch } from './match.ts';
import { PASS_SPEED } from './kick.ts';
import type { PitchState, PlayerRef, Side } from './pitch.ts';

/** Surnames by card id. A card without one is named by nothing. */
export type SurnameBook = Readonly<Record<string, string>>;

interface EventAt {
	/** The whole step of play this happened on. */
	readonly step: number;
}

/** What happened on one step. A surname is null when the book has none. */
export type LiveEvent = EventAt &
	(
		| { readonly kind: 'kick-off' }
		| {
				readonly kind: 'pass';
				readonly side: Side;
				readonly from: string | null;
				/** The teammate who took the pass, or null when nobody on the side did. */
				readonly to: string | null;
		  }
		| { readonly kind: 'shot'; readonly side: Side; readonly by: string | null }
		| { readonly kind: 'tackle'; readonly side: Side; readonly by: string | null }
		| { readonly kind: 'save'; readonly side: Side; readonly by: string | null }
		| { readonly kind: 'goal'; readonly side: Side; readonly scorer: string | null }
		| { readonly kind: 'half-time' }
		| { readonly kind: 'full-time' }
	);

/** What the events need to remember from one step to the next. */
export interface EventMemory {
	/** The player who last kicked the ball, who scores if it goes in. */
	readonly lastKick: PlayerRef | null;
	/** The passer of a pass nobody has taken yet. */
	readonly passFrom: PlayerRef | null;
}

export const NO_EVENT_MEMORY: EventMemory = { lastKick: null, passFrom: null };

interface StepRecord {
	readonly before: LiveMatch;
	readonly after: LiveMatch;
	readonly names: SurnameBook;
	readonly memory: EventMemory;
}

interface Part {
	readonly events: LiveEvent[];
	readonly memory: EventMemory;
}

type Namer = (ref: PlayerRef | null) => string | null;

function surnameOf(pitch: PitchState, ref: PlayerRef | null, names: SurnameBook): string | null {
	const id = ref === null ? undefined : pitch.players[ref.side][ref.index]?.id;
	return id !== undefined && Object.hasOwn(names, id) ? (names[id] ?? null) : null;
}

const sameRef = (a: PlayerRef, b: PlayerRef): boolean => a.side === b.side && a.index === b.index;

/**
 * The kick the carrier made this step, or null. A kicked ball leaves the carrier's feet
 * with its kicker set, and it is a shot when it is faster than any pass.
 */
function kickOf(before: PitchState, after: PitchState): { by: PlayerRef; shot: boolean } | null {
	const { carrier } = before.ball;
	const { kicker, vel } = after.ball;
	if (carrier === null || after.ball.carrier !== null || kicker === null) return null;
	if (!sameRef(kicker.by, carrier)) return null;
	return { by: carrier, shot: Math.hypot(vel.x, vel.y) > PASS_SPEED + 1e-6 };
}

/** The pass a side ends when `to` takes the ball. It names no receiver for a stray one. */
function endedPass(memory: EventMemory, to: PlayerRef | null, step: number, name: Namer): Part {
	const { passFrom } = memory;
	if (passFrom === null) return { events: [], memory };
	const received = to !== null && to.side === passFrom.side && to.index !== passFrom.index;
	const pass: LiveEvent = {
		kind: 'pass',
		step,
		side: passFrom.side,
		from: name(passFrom),
		to: received ? name(to) : null
	};
	return { events: [pass], memory: { ...memory, passFrom: null } };
}

/** The kick, tackle, pass or save that the ball's move shows. */
function ballEvents(record: StepRecord, name: Namer): Part {
	const { before, after, memory } = record;
	const step = after.steps;
	const kick = kickOf(before.pitch, after.pitch);
	const was = before.pitch.ball;
	const now = after.pitch.ball;
	if (kick !== null) {
		const events: LiveEvent[] = kick.shot
			? [{ kind: 'shot', step, side: kick.by.side, by: name(kick.by) }]
			: [];
		return { events, memory: { lastKick: kick.by, passFrom: kick.shot ? null : kick.by } };
	}
	if (was.carrier !== null) {
		const taken = now.carrier !== null && was.carrier.side !== now.carrier.side;
		const events: LiveEvent[] = taken
			? [{ kind: 'tackle', step, side: now.carrier.side, by: name(now.carrier) }]
			: [];
		return { events, memory };
	}
	if (now.carrier !== null) return endedPass(memory, now.carrier, step, name);
	const keeper = now.kicker?.by;
	const newKeeperKick =
		keeper?.index === 0 && (was.kicker === null || !sameRef(was.kicker.by, keeper));
	if (!newKeeperKick) return { events: [], memory };
	const ended = endedPass(memory, null, step, name);
	const save: LiveEvent = { kind: 'save', step, side: keeper.side, by: name(keeper) };
	return { events: [...ended.events, save], memory: { ...ended.memory, lastKick: keeper } };
}

const hasScored = (before: LiveMatch, after: LiveMatch): boolean =>
	after.pitch.score.home !== before.pitch.score.home ||
	after.pitch.score.away !== before.pitch.score.away;

/** A goal, which ends any pass in flight. */
function goalEvents(record: StepRecord, part: Part, name: Namer): Part {
	const { before, after } = record;
	const scorer = after.pitch.lastScorer;
	if (!hasScored(before, after) || scorer === null) return part;
	const ended = endedPass(part.memory, null, after.steps, name);
	const { lastKick } = ended.memory;
	const shooter = lastKick !== null && lastKick.side === scorer ? lastKick : null;
	const goal: LiveEvent = { kind: 'goal', step: after.steps, side: scorer, scorer: name(shooter) };
	return {
		events: [...part.events, ...ended.events, goal],
		memory: { lastKick: null, passFrom: null }
	};
}

/**
 * The events of one step, and what to remember for the next. A pass is named when
 * someone takes the ball, so it carries the receiver, or none for a stray one.
 */
export function describeStep(
	before: LiveMatch,
	after: LiveMatch,
	names: SurnameBook,
	memory: EventMemory
): { events: LiveEvent[]; memory: EventMemory } {
	const record: StepRecord = { before, after, names, memory };
	const step = after.steps;
	const name: Namer = (ref) => surnameOf(after.pitch, ref, names);
	const played = goalEvents(record, ballEvents(record, name), name);
	const halfTime = after.half !== before.half;
	const fullTime = after.phase === 'over';
	const kickOff = !fullTime && (before.steps === 0 || halfTime || hasScored(before, after));
	const events: LiveEvent[] = [
		...played.events,
		...(halfTime ? [{ kind: 'half-time', step } as const] : []),
		...(fullTime ? [{ kind: 'full-time', step } as const] : []),
		...(kickOff ? [{ kind: 'kick-off', step } as const] : [])
	];
	return { events, memory: halfTime ? NO_EVENT_MEMORY : played.memory };
}
