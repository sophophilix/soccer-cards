/** Eight shots make a round. */
export const KEEP_SHOTS = 8;

/** The way the keeper dives, and the part of the goal a shot goes to. */
export const DIVE_DIRECTIONS = ['left', 'right', 'up', 'down'] as const;
export type DiveDirection = (typeof DIVE_DIRECTIONS)[number];

/** The pitch is 300 by 220 units. The keeper rests at `rest` and dives to the point of the way it dives. */
export const KEEP_PITCH = {
	rest: { x: 150, y: 150 },
	zones: {
		left: { x: 80, y: 150 },
		right: { x: 220, y: 150 },
		up: { x: 150, y: 106 },
		down: { x: 150, y: 182 }
	}
} as const;

/** A finger must move this far (in pixels) before it counts as a swipe. */
export const SWIPE_MIN_PX = 24;

const SPREAD_UNITS = 70;
const FLIGHT_SECONDS = 1.5;
const SLOW_FACTOR = 2.2;
const FIRST_WAIT_SECONDS = 1;
const MIN_WAIT_SECONDS = 0.8;
const WAIT_RANGE_SECONDS = 0.6;
const RESULT_PAUSE_SECONDS = 1;
const MAX_STEP_SECONDS = 0.05;

/** `wait` before a shot, `fly` while the ball is in the air, `result` for the pause after it lands. */
type KeepPhase = 'wait' | 'fly' | 'result';

/**
 * One round of goalkeeping at one moment. `shots` is how many have landed, `saves` how many were saved. `zone` is the part of the goal
 * the ball flies to, from `x0`, taking `flight` seconds of which `t` have passed. `dive` is the
 * way the keeper dives for this shot and `diveT` the seconds since. `rest` is the seconds left
 * of a pause and `say` what happened last.
 */
export interface Keep {
	readonly phase: KeepPhase;
	readonly shots: number;
	readonly saves: number;
	readonly zone: DiveDirection | null;
	readonly x0: number;
	readonly flight: number;
	readonly t: number;
	readonly dive: DiveDirection | null;
	readonly diveT: number;
	readonly rest: number;
	readonly say: string;
}

/** A new round: the keeper waits for the first shot. */
export function startKeep(): Keep {
	return {
		phase: 'wait',
		shots: 0,
		saves: 0,
		zone: null,
		x0: KEEP_PITCH.rest.x,
		flight: FLIGHT_SECONDS,
		t: 0,
		dive: null,
		diveT: 0,
		rest: FIRST_WAIT_SECONDS,
		say: `Goalkeeping. Shot 1 of ${String(KEEP_SHOTS)}. Swipe to dive.`
	};
}

/** The way a swipe of `dx` by `dy` pixels dives, or null while it is too short (a tap). */
export function swipeDirection(dx: number, dy: number): DiveDirection | null {
	if (Math.hypot(dx, dy) < SWIPE_MIN_PX) return null;
	if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
	return dy < 0 ? 'up' : 'down';
}

/** The way an arrow key dives, or null for any other key. */
export function keyDirection(key: string): DiveDirection | null {
	switch (key) {
		case 'ArrowLeft':
			return 'left';
		case 'ArrowRight':
			return 'right';
		case 'ArrowUp':
			return 'up';
		case 'ArrowDown':
			return 'down';
		default:
			return null;
	}
}

/** One dive for each shot. It counts before the ball is struck and while it flies, never after it lands. */
export function diveKeeper(keep: Keep, direction: DiveDirection): Keep {
	if (keep.dive !== null || keep.phase === 'result') return keep;
	return { ...keep, dive: direction, diveT: 0 };
}

function landed(keep: Keep, factor: number): Keep {
	const saved = keep.dive !== null && keep.dive === keep.zone;
	const shots = keep.shots + 1;
	const verdict = saved
		? 'Saved!'
		: keep.dive === null
			? 'Goal. Swipe to dive next time.'
			: 'Goal. Watch the ball, then dive its way.';
	const next = shots < KEEP_SHOTS ? ` Shot ${String(shots + 1)} of ${String(KEEP_SHOTS)}.` : '';
	return {
		...keep,
		phase: 'result',
		shots,
		saves: saved ? keep.saves + 1 : keep.saves,
		rest: RESULT_PAUSE_SECONDS * factor,
		say: verdict + next
	};
}

/**
 * Moves the round on by `seconds` (no more than 0.05 counts), slower when `slow` is set.
 * `random` gives a number from 0 up to but not including 1: it picks the shot and the next wait.
 */
export function stepKeep(keep: Keep, seconds: number, slow: boolean, random: () => number): Keep {
	const dt = Math.min(MAX_STEP_SECONDS, seconds);
	const factor = slow ? SLOW_FACTOR : 1;
	const moved = keep.dive === null ? keep : { ...keep, diveT: keep.diveT + dt };
	switch (moved.phase) {
		case 'wait': {
			const rest = moved.rest - dt;
			if (rest > 0) return { ...moved, rest };
			const zone = DIVE_DIRECTIONS[Math.floor(random() * DIVE_DIRECTIONS.length)] ?? 'left';
			return {
				...moved,
				phase: 'fly',
				rest: 0,
				zone,
				x0: KEEP_PITCH.rest.x + (random() * 2 - 1) * SPREAD_UNITS,
				flight: FLIGHT_SECONDS * factor,
				t: 0
			};
		}
		case 'fly': {
			const t = moved.t + dt;
			return t >= moved.flight ? landed({ ...moved, t: moved.flight }, factor) : { ...moved, t };
		}
		case 'result': {
			const rest = Math.max(0, moved.rest - dt);
			if (rest > 0 || moved.shots >= KEEP_SHOTS) return { ...moved, rest };
			return {
				...moved,
				phase: 'wait',
				rest: (MIN_WAIT_SECONDS + random() * WAIT_RANGE_SECONDS) * factor,
				zone: null,
				dive: null,
				diveT: 0,
				t: 0
			};
		}
		default: {
			const never: never = moved.phase;
			return never;
		}
	}
}

/** True once the eighth shot has had its pause, so the round can report its points. */
export function isKeepOver(keep: Keep): boolean {
	return keep.phase === 'result' && keep.shots >= KEEP_SHOTS && keep.rest <= 0;
}
