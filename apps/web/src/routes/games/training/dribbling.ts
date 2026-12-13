import type { Random } from '@soccer-cards/game';
import { plural } from '../transfer-trail/trail-words.ts';

/** The pitch is 300 wide and 780 tall. A window `view` tall scrolls past it, as the child runs. */
export const DRIBBLE = {
	cones: 10,
	gap: 60,
	width: 300,
	worldHeight: 780,
	firstY: 620,
	playerRadius: 8,
	coneRadius: 9,
	view: 220
} as const;

const START_X = 150;
const START_FROM_BOTTOM = 60;
const SPEED_PER_SECOND = 70;
const SLOW_FACTOR = 0.5;
const LEFT_CONE_X = 110;
const RIGHT_CONE_X = 190;
const CONE_WOBBLE = 25;
const CAMERA_LEAD = 150;
const FINGER_DEAD_ZONE = 3;
const MAX_STEP_SECONDS = 0.05;
const TOUCH_PAUSE_SECONDS = 1.2;
const TOUCH_PAUSE_SLOW_SECONDS = 2;
const DONE_PAUSE_SECONDS = 1;

/** The keys that run the player. */
export type DribbleKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';

/** A cone, and whether the player touched it. */
interface Cone {
	readonly x: number;
	readonly y: number;
	readonly isHit: boolean;
}

/** A finger on the pitch: its pointer id and its place in the 300 by 220 window. */
interface Finger {
	readonly id: number;
	readonly x: number;
	readonly y: number;
}

/** A place in the window, in the same units as the pitch's width. */
export interface WindowPoint {
	readonly x: number;
	readonly y: number;
}

/** One round of dribbling. `rest` is the seconds left of the pause once the round is `over`; `say` is what happened last. */
export interface Dribble {
	readonly phase: 'run' | 'over';
	readonly x: number;
	readonly y: number;
	readonly passed: number;
	readonly cones: readonly Cone[];
	readonly finger: Finger | null;
	readonly keys: readonly DribbleKey[];
	readonly rest: number;
	readonly say: string;
}

/** A new round: ten cones in a zig-zag, placed with the injected random source, and the player at the bottom. */
export function startDribble(random: Random): Dribble {
	const cones = Array.from({ length: DRIBBLE.cones }, (_, n): Cone => {
		const wobble = random.nextInt(-CONE_WOBBLE, CONE_WOBBLE);
		const x = (n % 2 === 0 ? LEFT_CONE_X : RIGHT_CONE_X) + wobble;
		return { x, y: DRIBBLE.firstY - n * DRIBBLE.gap, isHit: false };
	});
	return {
		phase: 'run',
		x: START_X,
		y: DRIBBLE.worldHeight - START_FROM_BOTTOM,
		passed: 0,
		cones,
		finger: null,
		keys: [],
		rest: 0,
		say: 'Dribbling. Hold to run. Ten cones make a round.'
	};
}

/** How far down the pitch the window starts, so the player stays in view. */
export function cameraTop(dribble: Dribble): number {
	return Math.max(0, Math.min(DRIBBLE.worldHeight - DRIBBLE.view, dribble.y - CAMERA_LEAD));
}

/** A key goes down (`isDown`) or up. Keys do nothing once the round is over. */
export function pressKey(dribble: Dribble, key: DribbleKey, isDown: boolean): Dribble {
	if (dribble.phase !== 'run') return dribble;
	const others = dribble.keys.filter((held) => held !== key);
	return { ...dribble, keys: isDown ? [...others, key] : others };
}

/** A finger goes down. A second finger, or a finger outside the pitch (`null`), is ignored. */
export function holdFinger(dribble: Dribble, id: number, point: WindowPoint | null): Dribble {
	if (dribble.phase !== 'run' || dribble.finger !== null || point === null) return dribble;
	return { ...dribble, finger: { id, x: point.x, y: point.y } };
}

/** The held finger slides. A finger that leaves the pitch (`null`) counts as lifted. */
export function moveFinger(dribble: Dribble, id: number, point: WindowPoint | null): Dribble {
	if (dribble.finger?.id !== id) return dribble;
	return { ...dribble, finger: point === null ? null : { id, x: point.x, y: point.y } };
}

/** The held finger lifts. */
export function liftFinger(dribble: Dribble, id: number): Dribble {
	return dribble.finger?.id === id ? { ...dribble, finger: null } : dribble;
}

/** Lets go of every key and finger, for a hidden page or a window that loses focus. */
export function letGo(dribble: Dribble): Dribble {
	return { ...dribble, keys: [], finger: null };
}

/** The way to run as a vector no longer than 1. Keys win over a finger, and two keys are no faster than one. */
function heading(dribble: Dribble): WindowPoint {
	const has = (key: DribbleKey): number => (dribble.keys.includes(key) ? 1 : 0);
	const keyX = has('ArrowRight') - has('ArrowLeft');
	const keyY = has('ArrowDown') - has('ArrowUp');
	if (keyX !== 0 || keyY !== 0) {
		const length = Math.hypot(keyX, keyY);
		return { x: keyX / length, y: keyY / length };
	}
	if (dribble.finger === null) return { x: 0, y: 0 };
	const dx = dribble.finger.x - dribble.x;
	const dy = dribble.finger.y + cameraTop(dribble) - dribble.y;
	const length = Math.hypot(dx, dy);
	return length < FINGER_DEAD_ZONE ? { x: 0, y: 0 } : { x: dx / length, y: dy / length };
}

const clamp = (value: number, low: number, high: number): number =>
	Math.max(low, Math.min(high, value));

function isTouching(dribble: Dribble, cone: Cone): boolean {
	const reach = DRIBBLE.playerRadius + DRIBBLE.coneRadius;
	return Math.hypot(dribble.x - cone.x, dribble.y - cone.y) < reach;
}

/** A cone is touched when the circles overlap, and passed once the player is clear above it. The last cone ends the round. */
function check(dribble: Dribble, slow: boolean): Dribble {
	const reach = DRIBBLE.playerRadius + DRIBBLE.coneRadius;
	const touched = dribble.cones.findIndex((cone) => isTouching(dribble, cone));
	if (touched >= 0) {
		return {
			...dribble,
			phase: 'over',
			finger: null,
			rest: slow ? TOUCH_PAUSE_SLOW_SECONDS : TOUCH_PAUSE_SECONDS,
			cones: dribble.cones.map((cone, n) => (n === touched ? { ...cone, isHit: true } : cone)),
			say: `You touched a cone. ${plural(dribble.passed, 'cone')} passed.`
		};
	}
	let passed = dribble.passed;
	while (
		passed < DRIBBLE.cones &&
		dribble.y < (dribble.cones[passed]?.y ?? Number.NEGATIVE_INFINITY) - reach
	) {
		passed += 1;
	}
	if (passed >= DRIBBLE.cones) {
		return {
			...dribble,
			phase: 'over',
			passed,
			finger: null,
			rest: DONE_PAUSE_SECONDS,
			say: 'Ten cones. Brilliant!'
		};
	}
	return passed === dribble.passed
		? dribble
		: { ...dribble, passed, say: `${String(passed)} of ${String(DRIBBLE.cones)}.` };
}

/** Moves the round on by `seconds` (no more than 0.05 counts), at half speed when `slow` is set. */
export function stepDribble(dribble: Dribble, seconds: number, slow: boolean): Dribble {
	const dt = Number.isFinite(seconds) ? Math.min(MAX_STEP_SECONDS, Math.max(0, seconds)) : 0;
	if (dribble.phase === 'over') return { ...dribble, rest: Math.max(0, dribble.rest - dt) };
	const way = heading(dribble);
	const reach = SPEED_PER_SECOND * (slow ? SLOW_FACTOR : 1) * dt;
	const { playerRadius } = DRIBBLE;
	const moved: Dribble = {
		...dribble,
		x: clamp(dribble.x + way.x * reach, playerRadius, DRIBBLE.width - playerRadius),
		y: clamp(dribble.y + way.y * reach, playerRadius, DRIBBLE.worldHeight - playerRadius)
	};
	return check(moved, slow);
}

/** True once the round has ended and its pause is over, so the round can report its points. */
export function isDribbleOver(dribble: Dribble): boolean {
	return dribble.phase === 'over' && dribble.rest <= 0;
}
