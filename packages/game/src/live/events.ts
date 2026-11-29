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

/**
 * The events of one step, and what to remember for the next. A pass is named when
 * someone takes the ball, so it carries the receiver, or none for a stray one.
 */
export function describeStep(record: StepRecord): { events: LiveEvent[]; memory: EventMemory } {
	const { before, after, inputs, names } = record;
	const step = after.steps;
	const name = (ref: PlayerRef | null): string | null => surnameOf(after.pitch, ref, names);
	const events: LiveEvent[] = [];
	let { lastKick, passFrom } = record.memory;
	const endPass = (to: PlayerRef | null): void => {
		if (passFrom === null) return;
		const received = to !== null && to.side === passFrom.side && to.index !== passFrom.index;
		events.push({
			kind: 'pass',
			step,
			side: passFrom.side,
			from: name(passFrom),
			to: received ? name(to) : null
		});
		passFrom = null;
	};

	const kick = kickOf(before.pitch, inputs);
	const was = before.pitch.ball;
	const now = after.pitch.ball;
	if (kick !== null) {
		lastKick = kick.by;
		passFrom = kick.shot ? null : kick.by;
		if (kick.shot) events.push({ kind: 'shot', step, side: kick.by.side, by: name(kick.by) });
	} else if (
		was.carrier !== null &&
		now.carrier !== null &&
		was.carrier.side !== now.carrier.side
	) {
		events.push({ kind: 'tackle', step, side: now.carrier.side, by: name(now.carrier) });
	} else if (was.carrier === null && now.carrier !== null) {
		endPass(now.carrier);
	} else if (
		was.carrier === null &&
		now.kicker !== null &&
		now.kicker.by.index === 0 &&
		(was.kicker === null || !sameRef(was.kicker.by, now.kicker.by))
	) {
		endPass(null);
		lastKick = now.kicker.by;
		events.push({ kind: 'save', step, side: now.kicker.by.side, by: name(now.kicker.by) });
	}

	const scorer = after.pitch.lastScorer;
	const scored =
		after.pitch.score.home !== before.pitch.score.home ||
		after.pitch.score.away !== before.pitch.score.away;
	if (scored && scorer !== null) {
		endPass(null);
		const shooter = lastKick !== null && lastKick.side === scorer ? lastKick : null;
		events.push({ kind: 'goal', step, side: scorer, scorer: name(shooter) });
		lastKick = null;
	}
	const halfTime = after.half !== before.half;
	if (halfTime) {
		events.push({ kind: 'half-time', step });
		lastKick = null;
		passFrom = null;
	}
	const fullTime = after.phase === 'over';
	if (fullTime) events.push({ kind: 'full-time', step });
	if (!fullTime && (before.steps === 0 || scored || halfTime)) {
		events.push({ kind: 'kick-off', step });
	}
	return { events, memory: { lastKick, passFrom } };
}
