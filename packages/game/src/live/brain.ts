import type { Division } from '../divisions.ts';
import type { Random } from '../random.ts';
import { GOAL_WIDTH, PITCH_LENGTH, PITCH_WIDTH } from './pitch.ts';
import type { PitchState, PlayerState, Side, SideInput, Vec } from './pitch.ts';

type DivisionId = Division['id'];

/** An opponent this close to the ball carrier marks them, so the carrier looks to pass. */
export const MARKED_DISTANCE = 8;
/** A carrier this close to the goal they attack shoots. */
export const SHOOT_DISTANCE = 30;
/** How many steps a side takes to react, by division. Fewer is faster. A caller applies it. */
export const REACTION_STEPS_BY_DIVISION: Readonly<Record<DivisionId, number>> = {
	'division-4': 30,
	'division-3': 24,
	'division-2': 18,
	'division-1': 12,
	'champions-league': 6
};
/** The chance, from 0 to 1, that a choice goes wrong, by division. */
export const MISTAKE_CHANCE_BY_DIVISION: Readonly<Record<DivisionId, number>> = {
	'division-4': 0.3,
	'division-3': 0.22,
	'division-2': 0.15,
	'division-1': 0.08,
	'champions-league': 0.03
};

/** A teammate must be this much nearer the goal than the carrier to count as in front. */
const FORWARD_GAIN = 1;
/** A player this close to a spot is there, and stands. */
const ARRIVED_DISTANCE = 1;
/** Players keep this far from every wall when they keep shape. */
const SHAPE_MARGIN = 3;
/** How far a spot follows the ball along the pitch, from 0 (not at all) to 1 (fully). */
const SHAPE_BALL_PULL = 0.4;
/** Points closer than this are the same point, which keeps a unit vector exact. */
const MIN_DISTANCE = 1e-6;
const MID_Y = PITCH_WIDTH / 2;
const STILL: Vec = { x: 0, y: 0 };
// Where each outfield player keeps shape, as shares of the length and width from the
// side's own goal. Index 0 is the goalkeeper, who has no spot.
const SHAPE = [
	null,
	{ along: 0.2, across: 0.25 },
	{ along: 0.2, across: 0.75 },
	{ along: 0.35, across: 0.5 },
	{ along: 0.5, across: 0.5 }
] as const;

const attackDirection = (side: Side): 1 | -1 => (side === 'home' ? 1 : -1);
const goalCentre = (side: Side): Vec => ({ x: side === 'home' ? PITCH_LENGTH : 0, y: MID_Y });
const distance = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The unit vector from one point to another, or zero when they are the same point. */
function unitTowards(from: Vec, to: Vec): Vec {
	const length = distance(from, to);
	return length < MIN_DISTANCE
		? STILL
		: { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
}

/** A quarter turn, which sends a player the wrong way. */
const wrongWay = (direction: Vec): Vec => ({ x: -direction.y, y: direction.x });

/** The outfield player of a side nearest a point, skipping `except`. The lower index wins a tie. */
function nearestOutfield(
	players: readonly PlayerState[],
	point: Vec,
	except: number | null
): number | null {
	return (
		players.reduce<{ index: number; distance: number } | null>((best, player, index) => {
			if (index === 0 || index === except) return best;
			const gap = distance(player.pos, point);
			return best === null || gap < best.distance ? { index, distance: gap } : best;
		}, null)?.index ?? null
	);
}

/** The outfield player of a side nearest the ball, for the child's switch and for a change of possession. */
export function switchPlayer(state: PitchState, side: Side): number {
	return nearestOutfield(state.players[side], state.ball.pos, null) ?? 1;
}

/** The nearest outfield teammate ahead of the carrier, as a point to pass to. */
function mateInFront(players: readonly PlayerState[], carrier: number, side: Side): Vec | null {
	const from = players[carrier]?.pos;
	if (from === undefined) return null;
	const ahead = players
		.filter((_, index) => index !== 0 && index !== carrier)
		.filter((mate) => (mate.pos.x - from.x) * attackDirection(side) >= FORWARD_GAIN);
	const nearest = ahead.reduce<PlayerState | null>(
		(best, mate) =>
			best === null || distance(mate.pos, from) < distance(best.pos, from) ? mate : best,
		null
	);
	return nearest?.pos ?? null;
}

const isMarked = (opponents: readonly PlayerState[], carrier: Vec): boolean =>
	opponents.some((opponent) => distance(opponent.pos, carrier) <= MARKED_DISTANCE);

/** What the side's ball carrier does: pass when marked, shoot when near, else run on. */
function withTheBall(state: PitchState, side: Side, index: number, mistake: boolean): SideInput {
	const own = state.players[side];
	const here = own[index]?.pos ?? state.ball.pos;
	const goal = goalCentre(side);
	const run = unitTowards(here, goal);
	const direction = run === STILL ? { x: attackDirection(side), y: 0 } : run;
	if (mistake) return { player: index, direction };
	const mate = mateInFront(own, index, side);
	const other: Side = side === 'home' ? 'away' : 'home';
	const mustPass = index === 0 || isMarked(state.players[other], here);
	if (mustPass && mate !== null) {
		return { player: index, direction: unitTowards(here, mate), action: 'pass' };
	}
	if (distance(here, goal) <= SHOOT_DISTANCE) return { player: index, direction, action: 'shoot' };
	return { player: index, direction };
}

/**
 * The input for a side the computer plays. It reads only the pitch, so it sees nothing a
 * child can't. The random generator decides a mistake, at the division's chance.
 */
export function chooseInput(
	state: PitchState,
	side: Side,
	division: DivisionId,
	random: Random
): SideInput {
	const mistake = random.chance(MISTAKE_CHANCE_BY_DIVISION[division]);
	const { carrier } = state.ball;
	if (carrier?.side === side) return withTheBall(state, side, carrier.index, mistake);
	const player = nearestOutfield(state.players[side], state.ball.pos, null) ?? 1;
	const from = state.players[side][player]?.pos ?? state.ball.pos;
	const direction = unitTowards(from, state.ball.pos);
	return { player, direction: mistake ? wrongWay(direction) : direction };
}

const clamp = (value: number, min: number, max: number): number =>
	Math.min(max, Math.max(min, value));

/** Where a player keeps shape: their own spot, drawn part of the way to the ball. */
function shapeSpot(side: Side, index: number, ball: Vec): Vec {
	const spot = SHAPE[index] ?? SHAPE[3];
	const homeX = PITCH_LENGTH * spot.along;
	const baseX = side === 'home' ? homeX : PITCH_LENGTH - homeX;
	const x = baseX + (ball.x - baseX) * SHAPE_BALL_PULL;
	return {
		x: clamp(x, SHAPE_MARGIN, PITCH_LENGTH - SHAPE_MARGIN),
		y: clamp(PITCH_WIDTH * spot.across, SHAPE_MARGIN, PITCH_WIDTH - SHAPE_MARGIN)
	};
}

const moveTo = (from: Vec, to: Vec): Vec =>
	distance(from, to) <= ARRIVED_DISTANCE ? STILL : unitTowards(from, to);

/**
 * How each of a side's players moves when the child controls `controlled`: one index per
 * player, zero for the goalkeeper and the controlled player. When the side lacks the
 * ball, the nearest other outfield player chases it and the rest keep shape.
 */
export function teammateMoves(state: PitchState, side: Side, controlled: number): readonly Vec[] {
	const own = state.players[side];
	const target = state.ball.pos;
	const chaser =
		state.ball.carrier?.side === side ? null : nearestOutfield(own, target, controlled);
	return own.map((player, index) => {
		if (index === 0 || index === controlled) return STILL;
		return index === chaser
			? unitTowards(player.pos, target)
			: moveTo(player.pos, shapeSpot(side, index, state.ball.pos));
	});
}
