import type { Card, CardId, Position } from '../cards.ts';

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
/** How far in front of a player a carried ball sits. */
const CARRY_OFFSET = 2;
const PLAYERS_PER_SIDE = 5;
const KICKER_INDEX = 4;
// Where each player stands for a kick-off, as shares of the length and width
// from the side's own goal. The kicker's spot is set apart from this table.
const FORMATION = [
	{ along: 0.04, across: 0.5 },
	{ along: 0.2, across: 0.25 },
	{ along: 0.2, across: 0.75 },
	{ along: 0.35, across: 0.5 }
] as const;

export type Side = 'home' | 'away';

export interface Vec {
	readonly x: number;
	readonly y: number;
}

export interface PlayerState {
	readonly id: CardId;
	readonly position: Position;
	readonly overall: number;
	readonly pos: Vec;
	/** A unit vector. */
	readonly facing: Vec;
}

export interface PlayerRef {
	readonly side: Side;
	readonly index: number;
}

export interface BallState {
	readonly pos: Vec;
	readonly vel: Vec;
	readonly carrier: PlayerRef | null;
}

/** One match's pitch. Each side's goalkeeper is at index 0. */
export interface PitchState {
	readonly players: Readonly<Record<Side, readonly PlayerState[]>>;
	readonly ball: BallState;
	readonly score: Readonly<Record<Side, number>>;
	readonly lastScorer: Side | null;
}

/** Which player a side moves, and the way. A direction longer than 1 counts as 1. */
export interface SideInput {
	readonly player: number;
	readonly direction: Vec;
}

export type PitchInputs = Readonly<Record<Side, SideInput>>;

export type PitchRefusal = 'needs-five-players' | 'needs-one-goalkeeper';

export type PitchResult =
	| { readonly ok: true; readonly value: PitchState }
	| { readonly ok: false; readonly reason: PitchRefusal; readonly side: Side };

const STILL: Vec = { x: 0, y: 0 };
/** Inputs that move nobody. */
export const IDLE_INPUTS: PitchInputs = {
	home: { player: 1, direction: STILL },
	away: { player: 1, direction: STILL }
};

const MID_Y = PITCH_WIDTH / 2;
const GOAL_TOP = MID_Y - GOAL_WIDTH / 2;
const GOAL_BOTTOM = MID_Y + GOAL_WIDTH / 2;
const OTHER_SIDE: Readonly<Record<Side, Side>> = { home: 'away', away: 'home' };

const clamp = (value: number, min: number, max: number): number =>
	Math.min(max, Math.max(min, value));

const clampTo = (pos: Vec, margin: number): Vec => ({
	x: clamp(pos.x, margin, PITCH_LENGTH - margin),
	y: clamp(pos.y, margin, PITCH_WIDTH - margin)
});

const feetOf = (player: PlayerState): Vec =>
	clampTo(
		{
			x: player.pos.x + player.facing.x * CARRY_OFFSET,
			y: player.pos.y + player.facing.y * CARRY_OFFSET
		},
		BALL_RADIUS
	);

function kickOffPlayers(side: Side, players: readonly PlayerState[]): PlayerState[] {
	const sign = side === 'home' ? 1 : -1;
	const spots: Vec[] = [
		...FORMATION.map(({ along, across }) => ({
			x: side === 'home' ? PITCH_LENGTH * along : PITCH_LENGTH * (1 - along),
			y: PITCH_WIDTH * across
		})),
		{ x: PITCH_LENGTH / 2 - sign * CARRY_OFFSET, y: MID_Y }
	];
	return players.map((player, index) => ({
		...player,
		pos: spots[index] ?? player.pos,
		facing: { x: sign, y: 0 }
	}));
}

/** Puts both sides at their kick-off places, with `kicker` on the ball at the centre. */
function atKickOff(state: PitchState, kicker: Side): PitchState {
	const players = {
		home: kickOffPlayers('home', state.players.home),
		away: kickOffPlayers('away', state.players.away)
	};
	const kickerState = players[kicker][KICKER_INDEX];
	return {
		...state,
		players,
		ball: {
			pos: kickerState === undefined ? { x: PITCH_LENGTH / 2, y: MID_Y } : feetOf(kickerState),
			vel: STILL,
			carrier: { side: kicker, index: KICKER_INDEX }
		}
	};
}

function toPlayers(cards: readonly Card[]): PlayerState[] | PitchRefusal {
	if (cards.length !== PLAYERS_PER_SIDE) return 'needs-five-players';
	const keepers = cards.filter((card) => card.position === 'GK');
	const [keeper] = keepers;
	if (keepers.length !== 1 || keeper === undefined) return 'needs-one-goalkeeper';
	return [keeper, ...cards.filter((card) => card.position !== 'GK')].map((card) => ({
		id: card.id,
		position: card.position,
		overall: card.overall,
		pos: STILL,
		facing: STILL
	}));
}

/** Sets up a match: five players a side, one of them the goalkeeper, home kicking off. */
export function createPitch(home: readonly Card[], away: readonly Card[]): PitchResult {
	const homePlayers = toPlayers(home);
	if (typeof homePlayers === 'string') return { ok: false, reason: homePlayers, side: 'home' };
	const awayPlayers = toPlayers(away);
	if (typeof awayPlayers === 'string') return { ok: false, reason: awayPlayers, side: 'away' };
	const empty: PitchState = {
		players: { home: homePlayers, away: awayPlayers },
		ball: { pos: STILL, vel: STILL, carrier: null },
		score: { home: 0, away: 0 },
		lastScorer: null
	};
	return { ok: true, value: atKickOff(empty, 'home') };
}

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
function rollBall(ball: BallState): { ball: BallState; scorer: Side | null } {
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

/** Advances the match by one fixed step and returns the new state. Players do not move yet. */
export function step(state: PitchState, _inputs: PitchInputs): PitchState {
	const { carrier } = state.ball;
	const carrying = carrier === null ? undefined : state.players[carrier.side][carrier.index];
	if (carrier !== null && carrying !== undefined) {
		return { ...state, ball: { pos: feetOf(carrying), vel: STILL, carrier } };
	}
	const rolled = rollBall(state.ball);
	if (rolled.scorer === null) return { ...state, ball: rolled.ball };
	const score = { ...state.score, [rolled.scorer]: state.score[rolled.scorer] + 1 };
	return atKickOff({ ...state, score, lastScorer: rolled.scorer }, OTHER_SIDE[rolled.scorer]);
}
