import type { Card, CardId, Position } from '../cards.ts';
import type { Random } from '../random.ts';
import {
	GOAL_BOTTOM,
	GOAL_TOP,
	PITCH_LENGTH,
	STEP_SECONDS,
	STILL,
	clamp,
	clampTo,
	feetOf,
	kickedBall,
	rollBall,
	takerOf
} from './ball.ts';
import { teammateMoves } from './brain.ts';
import { KEEPER_BOX_DEPTH, saved, towardsBall, tryTackle } from './defend.ts';
import type { KickAction } from './kick.ts';
import { atKickOff } from './kickoff.ts';

export { GOAL_WIDTH, PITCH_LENGTH, PITCH_WIDTH, STEP_SECONDS, WALL_BOUNCE } from './ball.ts';

/** Running speed in units per second, before a card's `overall` scales it. */
export const BASE_SPEED = 20;
const PLAYER_RADIUS = 1.5;
const PLAYERS_PER_SIDE = 5;
const SPEED_FACTOR_AT_MIN = 0.9;
const SPEED_FACTOR_SPREAD = 0.2;
const MIN_OVERALL = 1;
const OVERALL_SPAN = 98;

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

/** Inputs that move nobody. */
export const IDLE_INPUTS: PitchInputs = {
	home: { player: 1, direction: STILL },
	away: { player: 1, direction: STILL }
};

const OTHER_SIDE: Readonly<Record<Side, Side>> = { home: 'away', away: 'home' };

/** The fastest a player with this `overall` runs, in units per second. */
export function topSpeed(overall: number): number {
	const share = (overall - MIN_OVERALL) / OVERALL_SPAN;
	return BASE_SPEED * (SPEED_FACTOR_AT_MIN + SPEED_FACTOR_SPREAD * share);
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
	inputs: PitchInputs,
	teammates: readonly Vec[]
) {
	const driven = index === inputs[side].player;
	const direction = driven
		? inputs[side].direction
		: index === 0
			? towardsBall(player.pos, state.ball.pos)
			: (teammates[index] ?? STILL);
	const cooled = { ...player, tackleWait: Math.max(0, player.tackleWait - 1) };
	const moved = movePlayer(cooled, direction);
	if (index !== 0) return moved;
	const { minX, maxX } = keeperBox(side);
	return {
		...moved,
		pos: { x: clamp(moved.pos.x, minX, maxX), y: clamp(moved.pos.y, GOAL_TOP, GOAL_BOTTOM) }
	};
}

function movePlayers(state: PitchState, inputs: PitchInputs): PitchState['players'] {
	const side = (key: Side): PlayerState[] => {
		const teammates = teammateMoves(state, key, inputs[key].player);
		return state.players[key].map((player, index) =>
			movedBy(player, index, key, state, inputs, teammates)
		);
	};
	return { home: side('home'), away: side('away') };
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
