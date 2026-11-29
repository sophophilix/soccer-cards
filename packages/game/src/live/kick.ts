import type { Random } from '../random.ts';

export type KickAction = 'none' | 'pass' | 'shoot';

interface Point {
	readonly x: number;
	readonly y: number;
}

/** What a kick needs to know about the player who takes it. */
export interface Kicker {
	readonly pos: Point;
	/** A unit vector, or zero before the player first moves. */
	readonly facing: Point;
	readonly control: number;
	readonly attack: number;
}

/** The goal mouth a kick heads for. */
export interface GoalMouth {
	readonly x: number;
	readonly centreY: number;
	readonly halfWidth: number;
}

/** The speed of every pass, in units per second. */
export const PASS_SPEED = 45;
/** The speed of a shot from an `attack` of 1, in units per second. */
export const SHOT_SPEED_MIN = 60;
/** The speed of a shot from an `attack` of 99, in units per second. */
export const SHOT_SPEED_MAX = 90;
/** The widest a pass strays from its line, in radians, at a `control` of 1. */
export const PASS_SPREAD_AT_MIN = 0.35;
/** The widest a pass strays from its line, in radians, at a `control` of 99. */
export const PASS_SPREAD_AT_MAX = 0.03;
/** The widest a shot strays from its line, in radians, at an `attack` of 1. */
export const SHOT_SPREAD_AT_MIN = 0.3;
/** The widest a shot strays from its line, in radians, at an `attack` of 99. */
export const SHOT_SPREAD_AT_MAX = 0.04;
/** Steps after a kick in which the kicker can't take the ball back. */
export const KICK_COOLDOWN_STEPS = 30;

const MIN_RATING = 1;
const MAX_RATING = 99;
const RATING_SPAN = MAX_RATING - MIN_RATING;
// A stray is a whole number from -RESOLUTION to RESOLUTION, scaled to -1 to 1.
const STRAY_RESOLUTION = 1000;

/** Where a rating sits from 0 (at 1) to 1 (at 99). A rating outside the range is cut to it. */
const shareOf = (rating: number): number =>
	Math.min(1, Math.max(0, (rating - MIN_RATING) / RATING_SPAN));

/** The widest stray, in radians, for a rating. It narrows in a line as the rating rises. */
export function spreadFor(rating: number, atMin: number, atMax: number): number {
	return atMin + (atMax - atMin) * shareOf(rating);
}

/** The speed of a shot for an `attack` rating. */
export function shotSpeed(attack: number): number {
	return SHOT_SPEED_MIN + (SHOT_SPEED_MAX - SHOT_SPEED_MIN) * shareOf(attack);
}

const unit = (from: Point, to: Point): Point | null => {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	const length = Math.hypot(dx, dy);
	return length === 0 ? null : { x: dx / length, y: dy / length };
};

const straightAt = (kicker: Kicker, goal: GoalMouth, aimY: number): Point =>
	unit(kicker.pos, { x: goal.x, y: aimY }) ?? { x: goal.x > kicker.pos.x ? 1 : -1, y: 0 };

/** The direction to the teammate nearest the way the kicker faces, if one is in front. */
function towardsMateInFront(kicker: Kicker, mates: readonly Point[]): Point | null {
	const best = mates.reduce<{ dir: Point; cosine: number } | null>((found, mate) => {
		const dir = unit(kicker.pos, mate);
		if (dir === null) return found;
		const cosine = dir.x * kicker.facing.x + dir.y * kicker.facing.y;
		return cosine > 0 && (found === null || cosine > found.cosine) ? { dir, cosine } : found;
	}, null);
	return best?.dir ?? null;
}

/** Turns a direction and scales it to a speed. With no generator the kick is true. */
function sent(line: Point, speed: number, spread: number, random: Random | undefined): Point {
	const share =
		random === undefined
			? 0
			: random.nextInt(-STRAY_RESOLUTION, STRAY_RESOLUTION) / STRAY_RESOLUTION;
	const angle = share * spread;
	const cos = Math.cos(angle);
	const sin = Math.sin(angle);
	return {
		x: (line.x * cos - line.y * sin) * speed,
		y: (line.x * sin + line.y * cos) * speed
	};
}

/**
 * The velocity of a pass. It goes to the teammate nearest the way the kicker
 * faces, else the way they face, else towards the goal they attack.
 */
export function passVelocity(
	kicker: Kicker,
	mates: readonly Point[],
	goal: GoalMouth,
	random: Random | undefined
): Point {
	const faces = kicker.facing.x !== 0 || kicker.facing.y !== 0;
	const line = faces
		? (towardsMateInFront(kicker, mates) ?? kicker.facing)
		: straightAt(kicker, goal, goal.centreY);
	const spread = spreadFor(kicker.control, PASS_SPREAD_AT_MIN, PASS_SPREAD_AT_MAX);
	return sent(line, PASS_SPEED, spread, random);
}

/**
 * The velocity of a shot. It aims across the goal mouth by the way the kicker
 * faces, and is faster than a pass.
 */
export function shotVelocity(kicker: Kicker, goal: GoalMouth, random: Random | undefined): Point {
	const aimY = goal.centreY + kicker.facing.y * goal.halfWidth;
	const spread = spreadFor(kicker.attack, SHOT_SPREAD_AT_MIN, SHOT_SPREAD_AT_MAX);
	return sent(straightAt(kicker, goal, aimY), shotSpeed(kicker.attack), spread, random);
}
