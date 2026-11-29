import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { aCard } from '../testing/cards.ts';
import {
	BASE_SPEED,
	GOAL_WIDTH,
	IDLE_INPUTS,
	PITCH_LENGTH,
	PITCH_WIDTH,
	STEP_SECONDS,
	createPitch,
	step,
	topSpeed
} from './pitch.ts';
import type { PitchInputs, PitchState } from './pitch.ts';
import { teammateMoves } from './brain.ts';

const aSide = (prefix: string, overall = 65): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK', overall }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`), overall }))
];

const aPitch = (homeOverall = 65): PitchState => {
	const result = createPitch(aSide('h', homeOverall), aSide('a'));
	if (!result.ok) throw new Error(result.reason);
	return result.value;
};

const withBall = (state: PitchState, ball: Partial<PitchState['ball']>): PitchState => ({
	...state,
	ball: { ...state.ball, carrier: null, vel: { x: 0, y: 0 }, ...ball }
});

const moving = (x: number, y: number, player = 1): PitchInputs => ({
	home: { player, direction: { x, y } },
	away: IDLE_INPUTS.away
});

const MID = PITCH_WIDTH / 2;
const FAR_FROM_PLAYERS = { x: PITCH_LENGTH / 2, y: 2 };
const NOWHERE = { x: 0, y: 0 };

describe('createPitch', () => {
	it('puts the kicker on the ball at the centre and each side on its own half', () => {
		const state = aPitch();
		expect(state.score).toEqual({ home: 0, away: 0 });
		expect(state.ball.pos).toEqual({ x: PITCH_LENGTH / 2, y: MID });
		expect(state.kickOff).toBe('home');
		expect(state.players.home.every((p) => p.pos.x < PITCH_LENGTH / 2)).toBe(true);
		expect(state.players.away.every((p) => p.pos.x > PITCH_LENGTH / 2)).toBe(true);
	});

	it('puts the goalkeeper first whatever order the cards come in', () => {
		const cards = aSide('h');
		const result = createPitch([...cards.slice(1), ...cards.slice(0, 1)], aSide('a'));
		expect(result.ok && result.value.players.home[0]?.position).toBe('GK');
	});

	it('refuses a side without five players', () => {
		expect(createPitch(aSide('h').slice(1), aSide('a'))).toEqual({
			ok: false,
			reason: 'needs-five-players',
			side: 'home'
		});
	});

	it('refuses a side without a goalkeeper', () => {
		const noKeeper = aSide('a').map((card) => ({ ...card, position: 'DF' as const }));
		expect(createPitch(aSide('h'), noKeeper)).toEqual({
			ok: false,
			reason: 'needs-one-goalkeeper',
			side: 'away'
		});
	});

	it('refuses a side with two goalkeepers', () => {
		const two = aSide('h').map((card, i) => (i < 2 ? { ...card, position: 'GK' as const } : card));
		expect(createPitch(two, aSide('a'))).toMatchObject({
			ok: false,
			reason: 'needs-one-goalkeeper'
		});
	});
});

describe('step', () => {
	it('does not change the state it is given', () => {
		const state = aPitch();
		const copy = structuredClone(state);
		step(state, moving(1, 0));
		expect(state).toEqual(copy);
	});

	it('moves the controlled player by the input only', () => {
		const state = withBall(aPitch(), { pos: FAR_FROM_PLAYERS });
		const next = step(state, moving(1, 0, 2));
		const before = state.players.home[2]?.pos ?? NOWHERE;
		const after = next.players.home[2]?.pos ?? NOWHERE;
		expect(after.y).toBeCloseTo(before.y, 9);
		expect(after.x - before.x).toBeCloseTo(topSpeed(65) * STEP_SECONDS, 9);
	});

	it('moves an uncontrolled outfield player by its teammate direction at top speed', () => {
		const state = withBall(aPitch(), { pos: FAR_FROM_PLAYERS });
		const direction = teammateMoves(state, 'home', 2)[3] ?? NOWHERE;
		const before = state.players.home[3]?.pos ?? NOWHERE;
		const after = step(state, moving(0, 0, 2)).players.home[3]?.pos ?? NOWHERE;
		expect(Math.hypot(direction.x, direction.y)).toBeGreaterThan(0);
		expect(after.x - before.x).toBeCloseTo(direction.x * topSpeed(65) * STEP_SECONDS, 9);
		expect(after.y - before.y).toBeCloseTo(direction.y * topSpeed(65) * STEP_SECONDS, 9);
	});

	it('moves the player the child just left by teammate directions', () => {
		const state = withBall(aPitch(), { pos: FAR_FROM_PLAYERS });
		const before = state.players.home[2]?.pos ?? NOWHERE;
		const after = step(state, moving(0, 0, 3)).players.home[2]?.pos ?? NOWHERE;
		expect(after).not.toEqual(before);
	});

	it('moves the other side by its own teammate directions too', () => {
		const state = withBall(aPitch(), { pos: FAR_FROM_PLAYERS });
		const before = state.players.away[3]?.pos ?? NOWHERE;
		const after = step(state, moving(0, 0)).players.away[3]?.pos ?? NOWHERE;
		expect(after).not.toEqual(before);
	});

	it('moves a diagonal no faster than a straight line', () => {
		const state = aPitch();
		const distance = (x: number, y: number): number => {
			const from = state.players.home[1]?.pos ?? NOWHERE;
			const to = step(state, moving(x, y)).players.home[1]?.pos ?? from;
			return Math.hypot(to.x - from.x, to.y - from.y);
		};
		expect(distance(1, 1)).toBeCloseTo(distance(1, 0), 9);
		expect(distance(3, 4)).toBeCloseTo(distance(1, 0), 9);
	});

	it('scales the top speed from 90% at overall 1 to 110% at overall 99', () => {
		expect(topSpeed(1)).toBeCloseTo(BASE_SPEED * 0.9, 9);
		expect(topSpeed(99)).toBeCloseTo(BASE_SPEED * 1.1, 9);
		const start = aPitch(99);
		const fast = step(start, moving(0, 1));
		const ran = (fast.players.home[1]?.pos.y ?? 0) - (start.players.home[1]?.pos.y ?? 0);
		expect(ran).toBeCloseTo(topSpeed(99) * STEP_SECONDS, 9);
	});

	it('keeps a player on the pitch', () => {
		const state = aPitch();
		const corner = state.players.home.map((p) => ({ ...p, pos: { x: 0.2, y: 0.2 } }));
		const next = step({ ...state, players: { ...state.players, home: corner } }, moving(-1, -1));
		expect(next.players.home[1]?.pos.x).toBeGreaterThan(0);
		expect(next.players.home[1]?.pos.y).toBeGreaterThan(0);
	});

	it('bounces the ball off a side wall', () => {
		const state = withBall(aPitch(), { pos: { x: 50, y: 1.2 }, vel: { x: 0, y: -30 } });
		const next = step(state, IDLE_INPUTS);
		expect(next.ball.vel.y).toBeGreaterThan(0);
		expect(next.ball.pos.y).toBeGreaterThan(0);
	});

	it('bounces a ball that would pass a wall in one step', () => {
		const state = withBall(aPitch(), { pos: { x: 50, y: 30 }, vel: { x: 0, y: 3000 } });
		const next = step(state, IDLE_INPUTS);
		expect(next.ball.pos.y).toBeLessThanOrEqual(PITCH_WIDTH);
		expect(next.ball.pos.y).toBeGreaterThanOrEqual(0);
		expect(next.ball.vel.y).toBeLessThan(0);
	});

	it('bounces the ball off an end wall beside the goal', () => {
		const state = withBall(aPitch(), { pos: { x: 1.5, y: 5 }, vel: { x: -60, y: 0 } });
		const next = step(state, IDLE_INPUTS);
		expect(next.ball.vel.x).toBeGreaterThan(0);
		expect(next.score).toEqual({ home: 0, away: 0 });
	});

	it('slows a loose ball and stops it', () => {
		const rolling = withBall(aPitch(), { pos: FAR_FROM_PLAYERS, vel: { x: 10, y: 0 } });
		expect(step(rolling, IDLE_INPUTS).ball.vel.x).toBeLessThan(10);
		const stopped = Array.from({ length: 2000 }).reduce<PitchState>(
			(s) => step(s, IDLE_INPUTS),
			rolling
		);
		expect(stopped.ball.vel).toEqual({ x: 0, y: 0 });
	});

	it('lets a player take a loose ball and keep it while running', () => {
		const state = aPitch();
		const runner = state.players.home[1]?.pos ?? NOWHERE;
		const loose = withBall(state, { pos: { x: runner.x + 1, y: runner.y } });
		const taken = step(loose, IDLE_INPUTS);
		expect(taken.ball.carrier).toEqual({ side: 'home', index: 1 });
		const later = Array.from({ length: 30 }).reduce<PitchState>(
			(s) => step(s, moving(0, 1)),
			taken
		);
		const feet = later.players.home[1]?.pos ?? NOWHERE;
		expect(later.ball.carrier).toEqual({ side: 'home', index: 1 });
		expect(Math.hypot(later.ball.pos.x - feet.x, later.ball.pos.y - feet.y)).toBeLessThan(3);
	});

	it('gives a ball both sides reach at once to the same one every time', () => {
		const state = aPitch();
		const spot = { x: PITCH_LENGTH / 2, y: 10 };
		const place = (x: number) => (p: (typeof state.players.home)[number], i: number) =>
			i === 1 ? { ...p, pos: { x, y: spot.y } } : p;
		const both: PitchState = {
			...withBall(state, { pos: spot }),
			players: {
				home: state.players.home.map(place(spot.x - 1)),
				away: state.players.away.map(place(spot.x + 1))
			}
		};
		const first = step(both, IDLE_INPUTS).ball.carrier;
		expect(first).toEqual({ side: 'home', index: 1 });
		expect(step(both, IDLE_INPUTS).ball.carrier).toEqual(first);
		const awayFirst = step({ ...both, kickOff: 'away' }, IDLE_INPUTS).ball.carrier;
		expect(awayFirst).toEqual({ side: 'away', index: 1 });
	});

	it('lets the kicker take the ball at kick-off without a move', () => {
		const taken = step(aPitch(), IDLE_INPUTS);
		expect(taken.ball.carrier).toEqual({ side: 'home', index: 4 });
		const swapped = step({ ...aPitch(), kickOff: 'away' }, IDLE_INPUTS);
		expect(swapped.ball.carrier).toEqual({ side: 'away', index: 4 });
	});

	it('ignores an input for a player the side does not have', () => {
		const state = aPitch();
		const next = step(state, moving(1, 0, 9));
		expect(next.players).toEqual(step(state, moving(0, 0, 9)).players);
	});

	it('keeps a ball stopped part-way over the goal line in play and lets a player take it', () => {
		const state = aPitch();
		const keeper = { x: 1.6, y: MID };
		const crowded = state.players.home.map((p, i) => (i === 0 ? { ...p, pos: keeper } : p));
		const mouth = withBall(
			{ ...state, players: { ...state.players, home: crowded } },
			{ pos: { x: -0.5, y: MID } }
		);
		const next = step(mouth, IDLE_INPUTS);
		expect(next.score).toEqual({ home: 0, away: 0 });
		expect(next.ball.carrier).toEqual({ side: 'home', index: 0 });
		expect(next.ball.pos.x).toBeGreaterThanOrEqual(0);
	});

	it('scores for the other side when the ball is wholly over the line between the posts', () => {
		const state = withBall(aPitch(), { pos: { x: 3, y: MID }, vel: { x: -400, y: 0 } });
		const next = step(state, IDLE_INPUTS);
		expect(next.score).toEqual({ home: 0, away: 1 });
		expect(next.lastScorer).toBe('away');
	});

	it('scores at the far goal for the home side', () => {
		const state = withBall(aPitch(), {
			pos: { x: PITCH_LENGTH - 3, y: MID },
			vel: { x: 400, y: 0 }
		});
		expect(step(state, IDLE_INPUTS).score).toEqual({ home: 1, away: 0 });
	});

	it('does not score a ball that goes in past the post', () => {
		const wide = MID + GOAL_WIDTH / 2 + 3;
		const state = withBall(aPitch(), { pos: { x: 3, y: wide }, vel: { x: -400, y: 0 } });
		expect(step(state, IDLE_INPUTS).score).toEqual({ home: 0, away: 0 });
	});

	it('resets to kick-off after a goal, with the side that let it in kicking off', () => {
		const state = withBall(aPitch(), { pos: { x: 3, y: MID }, vel: { x: -400, y: 0 } });
		const next = step(state, IDLE_INPUTS);
		expect(next.ball.pos).toEqual({ x: PITCH_LENGTH / 2, y: MID });
		expect(next.kickOff).toBe('home');
		const again = withBall(next, { pos: { x: PITCH_LENGTH - 3, y: MID }, vel: { x: 400, y: 0 } });
		const second = step(again, IDLE_INPUTS);
		expect(second.score).toEqual({ home: 1, away: 1 });
		expect(second.kickOff).toBe('away');
		expect(second.players.home[0]?.pos).toEqual(aPitch().players.home[0]?.pos);
	});

	it('gives the same states for the same inputs', () => {
		const run = (): PitchState =>
			Array.from({ length: 50 }).reduce<PitchState>((s) => step(s, moving(1, 0.5)), aPitch());
		expect(run()).toEqual(run());
	});
});
