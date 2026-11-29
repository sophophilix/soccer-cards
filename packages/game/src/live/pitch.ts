import type { Card, CardId, Position } from '../cards.ts';
import type { Random } from '../random.ts';
import { KEEPER_BOX_DEPTH, saved, towardsBall, tryTackle } from './defend.ts';
import { KICK_COOLDOWN_STEPS, passVelocity, shotVelocity } from './kick.ts';
import type { GoalMouth, KickAction } from './kick.ts';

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
/** Running speed in units per second, before a card's `overall` scales it. */
export const BASE_SPEED = 20;
const PLAYER_RADIUS = 1.5;
const BALL_RADIUS = 1;
/** A player this close to a loose ball takes it. */
const TOUCH_RANGE = 3;
/** How far in front of a player a carried ball sits. */
const CARRY_OFFSET = 2;
const PLAYERS_PER_SIDE = 5;
const KICKER_GAP = 2;
const SPEED_FACTOR_AT_MIN = 0.9;
const SPEED_FACTOR_SPREAD = 0.2;
const MIN_OVERALL = 1;
const OVERALL_SPAN = 98;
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
	/** The card's `control`, which shapes a pass. */
	readonly control: number;
	/** The card's `attack`, which shapes a shot. */
	readonly attack: number;
	/** The card's `defence`, which shapes a tackle. */
	readonly defence: number;
	/** Steps until this player can try another tackle. */
	readonly tackleWait: number;
	readonly pos: Vec;
	/** A unit vector, or zero before the player first moves. */
	readonly facing: Vec;
}

export interface PlayerRef {
	readonly side: Side;
	readonly index: number;
}

export interface BallState {
	readonly pos: Vec;
	readonly vel: Vec;
	/** The player running with the ball, or null while it is loose. */
	readonly carrier: PlayerRef | null;
	/** The player who just kicked the ball, who can't retake it until `stepsLeft` runs out. */
	readonly kicker: { readonly by: PlayerRef; readonly stepsLeft: number } | null;
	/** The side whose kick sent the ball loose, until a player takes it. */
	readonly kickedBy?: Side | null | undefined;
}

/** One match's pitch. Each side's goalkeeper is at index 0. */
export interface PitchState {
	readonly players: Readonly<Record<Side, readonly PlayerState[]>>;
	readonly ball: BallState;
	readonly score: Readonly<Record<Side, number>>;
	readonly lastScorer: Side | null;
	/** The side that kicks off next. */
	readonly kickOff: Side;
}

/**
 * Which player a side moves, and the way. A direction longer than 1 counts as 1.
 * An action counts only from the player who carries the ball.
 */
export interface SideInput {
	readonly player: number;
	readonly direction: Vec;
	readonly action?: KickAction;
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

/** The fastest a player with this `overall` runs, in units per second. */
export function topSpeed(overall: number): number {
	const share = (overall - MIN_OVERALL) / OVERALL_SPAN;
	return BASE_SPEED * (SPEED_FACTOR_AT_MIN + SPEED_FACTOR_SPREAD * share);
}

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
	const spots: Vec[] = [
		...FORMATION.map(({ along, across }) => ({
			x: side === 'home' ? PITCH_LENGTH * along : PITCH_LENGTH * (1 - along),
			y: PITCH_WIDTH * across
		})),
		{ x: PITCH_LENGTH / 2 + (side === 'home' ? -KICKER_GAP : KICKER_GAP), y: MID_Y }
	];
	const facing = { x: side === 'home' ? 1 : -1, y: 0 };
	return players.map((player, index) => ({ ...player, pos: spots[index] ?? player.pos, facing }));
}

/** Puts both sides at their kick-off places and the ball at the centre. */
function atKickOff(state: PitchState, kickOff: Side): PitchState {
	const players = {
		home: kickOffPlayers('home', state.players.home),
		away: kickOffPlayers('away', state.players.away)
	};
	return {
		...state,
		players,
		kickOff,
		ball: {
			pos: { x: PITCH_LENGTH / 2, y: MID_Y },
			vel: STILL,
			carrier: null,
			kicker: null,
			kickedBy: null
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
		control: card.control,
		attack: card.attack,
		defence: card.defence,
		tackleWait: 0,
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
		ball: { pos: STILL, vel: STILL, carrier: null, kicker: null, kickedBy: null },
		score: { home: 0, away: 0 },
		lastScorer: null,
		kickOff: 'home'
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

function movePlayer(player: PlayerState, direction: Vec): PlayerState {
	const x = Number.isFinite(direction.x) ? direction.x : 0;
	const y = Number.isFinite(direction.y) ? direction.y : 0;
	const length = Math.hypot(x, y);
	if (length === 0) return player;
	// A direction longer than 1 is cut to 1, so a diagonal is no faster.
	const reach = topSpeed(player.overall) * STEP_SECONDS * Math.min(1, length);
	return {
		...player,
		pos: clampTo(
			{ x: player.pos.x + (x / length) * reach, y: player.pos.y + (y / length) * reach },
			PLAYER_RADIUS
		),
		facing: { x: x / length, y: y / length }
	};
}

/** The box a side's goalkeeper stays in, in front of its own goal. */
const keeperBox = (side: Side): { minX: number; maxX: number } =>
	side === 'home'
		? { minX: PLAYER_RADIUS, maxX: PLAYER_RADIUS + KEEPER_BOX_DEPTH }
		: { minX: PITCH_LENGTH - PLAYER_RADIUS - KEEPER_BOX_DEPTH, maxX: PITCH_LENGTH - PLAYER_RADIUS };

/** Moves one player: the one the child or computer drives, or a goalkeeper left to itself. */
function movedBy(
	player: PlayerState,
	index: number,
	side: Side,
	state: PitchState,
	inputs: PitchInputs
) {
	const driven = index === inputs[side].player;
	const direction = driven ? inputs[side].direction : towardsBall(player.pos, state.ball.pos);
	const cooled = { ...player, tackleWait: Math.max(0, player.tackleWait - 1) };
	if (!driven && index !== 0) return cooled;
	const moved = movePlayer(cooled, direction);
	if (index !== 0) return moved;
	const { minX, maxX } = keeperBox(side);
	return {
		...moved,
		pos: { x: clamp(moved.pos.x, minX, maxX), y: clamp(moved.pos.y, GOAL_TOP, GOAL_BOTTOM) }
	};
}

function movePlayers(state: PitchState, inputs: PitchInputs): PitchState['players'] {
	const side = (key: Side): PlayerState[] =>
		state.players[key].map((player, index) => movedBy(player, index, key, state, inputs));
	return { home: side('home'), away: side('away') };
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
function kickedBall(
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
function takerOf(state: PitchState, players: PitchState['players'], ball: Vec): PlayerRef | null {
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

/**
 * Advances the match by one fixed step and returns the new state. The generator
 * spreads passes and shots, so a replay with the same seed gives the same states.
 * Without one, kicks go true.
 */
export function step(state: PitchState, inputs: PitchInputs, random?: Random): PitchState {
	const players = movePlayers(state, inputs);
	const { carrier } = state.ball;
	const carrying = carrier === null ? undefined : players[carrier.side][carrier.index];
	if (carrier !== null && carrying !== undefined) {
		const kicked = kickedBall(state, players, inputs, random);
		if (kicked !== null) return { ...state, players, ball: kicked };
		const held = { pos: feetOf(carrying), vel: STILL, carrier, kicker: null, kickedBy: null };
		const tackle = tryTackle(players, carrier, random);
		const taker =
			tackle.winner === null ? undefined : players[tackle.winner.side][tackle.winner.index];
		const ball =
			tackle.winner === null || taker === undefined
				? held
				: { ...held, pos: feetOf(taker), carrier: tackle.winner };
		return { ...state, players: tackle.players, ball };
	}
	const { kicker } = state.ball;
	const waiting =
		kicker !== null && kicker.stepsLeft > 1 ? { ...kicker, stepsLeft: kicker.stepsLeft - 1 } : null;
	const rolled = rollBall({ ...state.ball, kicker: waiting });
	const stopped = saved(players, rolled.ball);
	if (stopped !== null) return { ...state, players, ball: stopped };
	if (rolled.scorer !== null) {
		const score = { ...state.score, [rolled.scorer]: state.score[rolled.scorer] + 1 };
		const afterGoal = { ...state, players, score, lastScorer: rolled.scorer };
		return atKickOff(afterGoal, OTHER_SIDE[rolled.scorer]);
	}
	const taker = takerOf(state, players, rolled.ball.pos);
	const takerState = taker === null ? undefined : players[taker.side][taker.index];
	if (taker === null || takerState === undefined) return { ...state, players, ball: rolled.ball };
	return {
		...state,
		players,
		ball: { pos: feetOf(takerState), vel: STILL, carrier: taker, kicker: null, kickedBy: null }
	};
}
