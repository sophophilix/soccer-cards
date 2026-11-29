import type { Random } from '../random.ts';
import { KICK_COOLDOWN_STEPS, passVelocity, shotVelocity } from './kick.ts';
import type { GoalMouth } from './kick.ts';
import type {
	BallState,
	PitchInputs,
	PitchState,
	PlayerRef,
	PlayerState,
	Side,
	Vec
} from './pitch.ts';

// The geometry lives here so that the ball and the kick-off can use it without
// importing `pitch.ts` back. `pitch.ts` exports the public names again.
/** The pitch is a walled rectangle in pitch units, not pixels. The home side defends x = 0. */
export const PITCH_LENGTH = 100;
export const PITCH_WIDTH = 60;
export const GOAL_WIDTH = 20;
/** The share of speed a ball keeps when it bounces off a wall. */
export const WALL_BOUNCE = 0.8;
/** The share of speed a loose ball keeps each step. */
const BALL_FRICTION = 0.98;
/** A loose ball slower than this, in units per second, stops. */
const BALL_STOP_SPEED = 0.2;
/** One step of the simulation, in seconds. */
export const STEP_SECONDS = 1 / 60;
const BALL_RADIUS = 1;
/** A player this close to a loose ball takes it. */
const TOUCH_RANGE = 3;
/** How far in front of a player a carried ball sits. */
const CARRY_OFFSET = 2;

export const STILL: Vec = { x: 0, y: 0 };
export const MID_Y = PITCH_WIDTH / 2;
export const GOAL_TOP = MID_Y - GOAL_WIDTH / 2;
export const GOAL_BOTTOM = MID_Y + GOAL_WIDTH / 2;

export const clamp = (value: number, min: number, max: number): number =>
	Math.min(max, Math.max(min, value));

export const clampTo = (pos: Vec, margin: number): Vec => ({
	x: clamp(pos.x, margin, PITCH_LENGTH - margin),
	y: clamp(pos.y, margin, PITCH_WIDTH - margin)
});

export const feetOf = (player: PlayerState): Vec =>
	clampTo(
		{
			x: player.pos.x + player.facing.x * CARRY_OFFSET,
			y: player.pos.y + player.facing.y * CARRY_OFFSET
		},
		BALL_RADIUS
	);

/** Folds one axis back inside its walls. A fast ball still bounces once. */
function bounceAxis(pos: number, vel: number, max: number): { pos: number; vel: number } {
	if (pos < BALL_RADIUS) {
		const folded = 2 * BALL_RADIUS - pos;
		return { pos: clamp(folded, BALL_RADIUS, max), vel: Math.abs(vel) * WALL_BOUNCE };
	}
	if (pos > max) {
		const folded = 2 * max - pos;
		return { pos: clamp(folded, BALL_RADIUS, max), vel: -Math.abs(vel) * WALL_BOUNCE };
	}
	return { pos, vel };
}

const slowed = (vel: Vec): Vec => {
	const kept = { x: vel.x * BALL_FRICTION, y: vel.y * BALL_FRICTION };
	return Math.hypot(kept.x, kept.y) < BALL_STOP_SPEED ? STILL : kept;
};

/** Moves a loose ball. It returns the scoring side when the ball ends wholly in a goal. */
export function rollBall(ball: BallState): { ball: BallState; scorer: Side | null } {
	const y = bounceAxis(
		ball.pos.y + ball.vel.y * STEP_SECONDS,
		ball.vel.y,
		PITCH_WIDTH - BALL_RADIUS
	);
	const nextX = ball.pos.x + ball.vel.x * STEP_SECONDS;
	const betweenPosts = y.pos - BALL_RADIUS >= GOAL_TOP && y.pos + BALL_RADIUS <= GOAL_BOTTOM;
	if (betweenPosts && nextX <= -BALL_RADIUS) return { ball, scorer: 'away' };
	if (betweenPosts && nextX >= PITCH_LENGTH + BALL_RADIUS) return { ball, scorer: 'home' };
	const x = betweenPosts
		? { pos: nextX, vel: ball.vel.x }
		: bounceAxis(nextX, ball.vel.x, PITCH_LENGTH - BALL_RADIUS);
	const vel = slowed({ x: x.vel, y: y.vel });
	return { ball: { ...ball, pos: { x: x.pos, y: y.pos }, vel }, scorer: null };
}

const isSame = (a: PlayerRef, b: PlayerRef | undefined): boolean =>
	a.side === b?.side && a.index === b.index;

/** The goal a side attacks. The home side attacks the far end. */
const goalOf = (side: Side): GoalMouth => ({
	x: side === 'home' ? PITCH_LENGTH : 0,
	centreY: MID_Y,
	halfWidth: GOAL_WIDTH / 2
});

/** The ball after the carrier kicks it, or null when they don't. */
export function kickedBall(
	state: PitchState,
	players: PitchState['players'],
	inputs: PitchInputs,
	random: Random | undefined
): BallState | null {
	const { carrier } = state.ball;
	const input = carrier === null ? undefined : inputs[carrier.side];
	const kicker = carrier === null ? undefined : players[carrier.side][carrier.index];
	const action = input?.action ?? 'none';
	if (carrier === null || input?.player !== carrier.index || kicker === undefined) return null;
	if (action === 'none') return null;
	const goal = goalOf(carrier.side);
	const mates = players[carrier.side].filter((_, i) => i !== carrier.index).map((m) => m.pos);
	const vel =
		action === 'pass'
			? passVelocity(kicker, mates, goal, random)
			: shotVelocity(kicker, goal, random);
	return {
		pos: feetOf(kicker),
		vel,
		carrier: null,
		kicker: { by: carrier, stepsLeft: KICK_COOLDOWN_STEPS },
		kickedBy: carrier.side
	};
}

/** The player who takes a loose ball. The nearest wins, then the kick-off side, then the lower index. */
export function takerOf(
	state: PitchState,
	players: PitchState['players'],
	ball: Vec
): PlayerRef | null {
	const barred = state.ball.kicker?.by;
	const order: readonly Side[] = state.kickOff === 'home' ? ['home', 'away'] : ['away', 'home'];
	const candidates = order.flatMap((side) =>
		players[side].map((player, index) => ({
			ref: { side, index },
			distance: Math.hypot(player.pos.x - ball.x, player.pos.y - ball.y)
		}))
	);
	const winner = candidates.reduce<(typeof candidates)[number] | null>(
		(best, one) =>
			one.distance <= TOUCH_RANGE &&
			!isSame(one.ref, barred) &&
			(best === null || one.distance < best.distance)
				? one
				: best,
		null
	);
	return winner?.ref ?? null;
}
