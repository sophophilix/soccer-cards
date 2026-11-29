import type { Random } from '../random.ts';
import { KICK_COOLDOWN_STEPS } from './kick.ts';
import type { BallState, PitchState, PlayerRef, Side } from './pitch.ts';

interface Point {
	readonly x: number;
	readonly y: number;
}

/** The chance a tackle wins the ball at a `defence` of 1 and of 99. */
export const TACKLE_CHANCE_MIN = 0.15;
export const TACKLE_CHANCE_MAX = 0.75;
/** How close an outfield player must be to the ball carrier to try a tackle. */
export const TACKLE_RANGE = 3;
/** Steps before the same player can try another tackle. */
export const TACKLE_COOLDOWN_STEPS = 45;
/** How far a goalkeeper reaches for a shot at an `overall` of 1 and of 99, in pitch units. */
export const SAVE_REACH_MIN = 3;
export const SAVE_REACH_MAX = 9;
/** The share of its speed a saved ball keeps as it bounces back out. */
export const SAVE_KEEP = 0.5;
/** How far in front of its goal line a goalkeeper may go. */
export const KEEPER_BOX_DEPTH = 10;

const MIN_RATING = 1;
const RATING_SPAN = 98;

/** A value that moves in a line from `atMin` at a rating of 1 to `atMax` at 99. */
const scaled = (rating: number, atMin: number, atMax: number): number => {
	const share = Math.min(1, Math.max(0, (rating - MIN_RATING) / RATING_SPAN));
	return atMin + (atMax - atMin) * share;
};

/** The chance a tackle by a player with this `defence` wins the ball. */
export function tackleChance(defence: number): number {
	return scaled(defence, TACKLE_CHANCE_MIN, TACKLE_CHANCE_MAX);
}

/** How far a goalkeeper with this `overall` reaches for a ball, in pitch units. */
export function saveReach(overall: number): number {
	return scaled(overall, SAVE_REACH_MIN, SAVE_REACH_MAX);
}

/** Whether a tackle wins. Without a generator it wins when it is at least an even chance. */
export function tackleWins(defence: number, random: Random | undefined): boolean {
	const chance = tackleChance(defence);
	return random === undefined ? chance >= 0.5 : random.chance(chance);
}

/** The way a goalkeeper steps to line up with the ball. It never leaves its own line. */
export function towardsBall(keeper: Point, ball: Point): Point {
	return { x: 0, y: ball.y - keeper.y };
}

const OTHER_SIDE: Readonly<Record<Side, Side>> = { home: 'away', away: 'home' };

/**
 * The nearest foe of the carrier within range, outfield and rested, tries a tackle, and
 * the lower index goes first when they are level. It returns who won the ball, if anyone.
 */
export function tryTackle(
	players: PitchState['players'],
	carrier: PlayerRef,
	random: Random | undefined
): { players: PitchState['players']; winner: PlayerRef | null } {
	const foe = OTHER_SIDE[carrier.side];
	const holder = players[carrier.side][carrier.index]?.pos ?? { x: 0, y: 0 };
	const near = players[foe].reduce<{ index: number; distance: number } | null>(
		(best, one, index) => {
			const distance = Math.hypot(one.pos.x - holder.x, one.pos.y - holder.y);
			const tries = index > 0 && one.tackleWait === 0 && distance <= TACKLE_RANGE;
			return tries && (best === null || distance < best.distance) ? { index, distance } : best;
		},
		null
	);
	const tackler = near === null ? undefined : players[foe][near.index];
	if (near === null || tackler === undefined) return { players, winner: null };
	const resting = players[foe].map((one, index) =>
		index === near.index ? { ...one, tackleWait: TACKLE_COOLDOWN_STEPS } : one
	);
	const winner = tackleWins(tackler.defence, random) ? { side: foe, index: near.index } : null;
	return { players: { ...players, [foe]: resting }, winner };
}

/** A loose ball a goalkeeper reaches bounces back out, unless their own side kicked it. */
export function saved(players: PitchState['players'], ball: BallState): BallState | null {
	if (ball.kickedBy === null || ball.kickedBy === undefined) return null;
	const side = OTHER_SIDE[ball.kickedBy];
	const keeper = players[side][0];
	if (keeper === undefined) return null;
	const out = side === 'home' ? 1 : -1;
	const reached = Math.hypot(keeper.pos.x - ball.pos.x, keeper.pos.y - ball.pos.y);
	if (reached > saveReach(keeper.overall) || ball.vel.x * out >= 0) return null;
	return {
		...ball,
		vel: { x: Math.abs(ball.vel.x) * SAVE_KEEP * out, y: ball.vel.y * SAVE_KEEP },
		kicker: { by: { side, index: 0 }, stepsLeft: KICK_COOLDOWN_STEPS },
		kickedBy: side
	};
}
