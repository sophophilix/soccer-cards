import { plural } from '../transfer-trail/trail-words.ts';

/** The pitch is 300 by 220 units. The ball falls from `top` to `floor`, and a tap counts inside the band. */
export const JUGGLE = {
	max: 10,
	top: 28,
	hitFrom: 140,
	hitTo: 184,
	floor: 192
} as const;

const FALL_SECONDS = 1.3;
const RISE_SECONDS = 0.45;
const SLOW_FACTOR = 2.2;
const FIRST_WAIT_SECONDS = 0.9;
const DROP_PAUSE_SECONDS = 1.2;
const DONE_PAUSE_SECONDS = 1;
const MAX_STEP_SECONDS = 0.05;

/** `wait` before the first fall, then `fall` and `rise`; `drop` and `done` are the pause before the round ends. */
export type JugglePhase = 'wait' | 'fall' | 'rise' | 'drop' | 'done';

/** One round of juggling at one moment. */
export interface Juggle {
	readonly phase: JugglePhase;
	readonly keeps: number;
	/** The ball's height on the pitch, from `JUGGLE.top` down to `JUGGLE.floor`. */
	readonly y: number;
	/** Seconds left in a `wait`, `drop` or `done` phase. */
	readonly rest: number;
	/** Seconds spent in a `rise`. */
	readonly t: number;
	/** Where the ball was when it last rose. */
	readonly from: number;
	/** What happened last, in words for the child. */
	readonly say: string;
}

/** A new round: the ball waits a moment at the top. */
export function startJuggle(): Juggle {
	return {
		phase: 'wait',
		keeps: 0,
		y: JUGGLE.top,
		rest: FIRST_WAIT_SECONDS,
		t: 0,
		from: JUGGLE.top,
		say: 'Juggling. Tap when the ball is in the white band.'
	};
}

function dropped(juggle: Juggle, say: string): Juggle {
	return {
		...juggle,
		phase: 'drop',
		rest: DROP_PAUSE_SECONDS,
		say: `${say} ${plural(juggle.keeps, 'keep')}.`
	};
}

/** A tap. Only a falling ball can be tapped: in the band it is a keep, outside it the ball drops. */
export function tapBall(juggle: Juggle): Juggle {
	if (juggle.phase !== 'fall') return juggle;
	if (juggle.y < JUGGLE.hitFrom || juggle.y > JUGGLE.hitTo) {
		return dropped(juggle, 'Too early. The ball dropped.');
	}
	const keeps = juggle.keeps + 1;
	if (keeps >= JUGGLE.max) {
		return {
			...juggle,
			phase: 'done',
			keeps,
			rest: DONE_PAUSE_SECONDS,
			say: 'Ten keeps. Brilliant!'
		};
	}
	return {
		...juggle,
		phase: 'rise',
		keeps,
		t: 0,
		from: juggle.y,
		say: `${String(keeps)} kept up.`
	};
}

/** Moves the round on by `seconds` (no more than 0.05 counts), slower when `slow` is set. */
export function stepJuggle(juggle: Juggle, seconds: number, slow: boolean): Juggle {
	const dt = Math.min(MAX_STEP_SECONDS, seconds);
	const factor = slow ? SLOW_FACTOR : 1;
	switch (juggle.phase) {
		case 'wait': {
			const rest = juggle.rest - dt;
			return rest <= 0 ? { ...juggle, phase: 'fall', rest: 0 } : { ...juggle, rest };
		}
		case 'rise': {
			const t = juggle.t + dt;
			const done = Math.min(1, t / (RISE_SECONDS * factor));
			const y = juggle.from + (JUGGLE.top - juggle.from) * (1 - (1 - done) * (1 - done));
			return done >= 1 ? { ...juggle, phase: 'fall', y, t: 0 } : { ...juggle, y, t };
		}
		case 'fall': {
			const y = Math.min(
				JUGGLE.floor,
				juggle.y + ((JUGGLE.floor - JUGGLE.top) / (FALL_SECONDS * factor)) * dt
			);
			return y > JUGGLE.hitTo
				? dropped({ ...juggle, y }, 'Too late. The ball dropped.')
				: { ...juggle, y };
		}
		case 'drop': {
			const y = Math.min(
				JUGGLE.floor,
				juggle.y + ((JUGGLE.floor - JUGGLE.top) / (FALL_SECONDS * factor)) * dt
			);
			return { ...juggle, y, rest: Math.max(0, juggle.rest - dt) };
		}
		case 'done':
			return { ...juggle, rest: Math.max(0, juggle.rest - dt) };
		default: {
			const never: never = juggle.phase;
			return never;
		}
	}
}

/** True once a dropped ball or the tenth keep has had its pause, so the round can report its points. */
export function isJuggleOver(juggle: Juggle): boolean {
	return (juggle.phase === 'drop' || juggle.phase === 'done') && juggle.rest <= 0;
}
