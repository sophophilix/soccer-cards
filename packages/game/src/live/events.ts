import type { LiveMatch } from './match.ts';
import type { PitchInputs, PitchState, PlayerRef, Side } from './pitch.ts';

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

export interface StepRecord {
	readonly before: LiveMatch;
	readonly after: LiveMatch;
	readonly inputs: PitchInputs;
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

/** The kick the carrier made this step, or null. The pitch kicks exactly when this says so. */
function kickOf(before: PitchState, inputs: PitchInputs): { by: PlayerRef; shot: boolean } | null {
	const { carrier } = before.ball;
	const input = carrier === null ? undefined : inputs[carrier.side];
	if (carrier === null || input?.player !== carrier.index) return null;
	if (input.action !== 'pass' && input.action !== 'shoot') return null;
	return { by: carrier, shot: input.action === 'shoot' };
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
	const { before, after, inputs, memory } = record;
	const step = after.steps;
	const kick = kickOf(before.pitch, inputs);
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
export function describeStep(record: StepRecord): { events: LiveEvent[]; memory: EventMemory } {
	const { before, after, names } = record;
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
