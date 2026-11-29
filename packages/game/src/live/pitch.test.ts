import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { aCard } from '../testing/cards.ts';
import { GOAL_WIDTH, IDLE_INPUTS, PITCH_LENGTH, PITCH_WIDTH, createPitch, step } from './pitch.ts';
import type { PitchState } from './pitch.ts';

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

const MID = PITCH_WIDTH / 2;
const FAR_FROM_PLAYERS = { x: PITCH_LENGTH / 2, y: 2 };

describe('createPitch', () => {
	it('puts the kicker on the ball at the centre and each side on its own half', () => {
		const state = aPitch();
		expect(state.score).toEqual({ home: 0, away: 0 });
		expect(state.ball.pos).toEqual({ x: PITCH_LENGTH / 2, y: MID });
		expect(state.ball.carrier).toEqual({ side: 'home', index: 4 });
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
		step(state, IDLE_INPUTS);
		expect(state).toEqual(copy);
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
		expect(next.ball.carrier).toEqual({ side: 'home', index: 4 });
		const again = withBall(next, { pos: { x: PITCH_LENGTH - 3, y: MID }, vel: { x: 400, y: 0 } });
		const second = step(again, IDLE_INPUTS);
		expect(second.score).toEqual({ home: 1, away: 1 });
		expect(second.ball.carrier).toEqual({ side: 'away', index: 4 });
		expect(second.players.home[0]?.pos).toEqual(aPitch().players.home[0]?.pos);
	});

	it('gives the same states for the same inputs', () => {
		const run = (): PitchState =>
			Array.from({ length: 50 }).reduce<PitchState>(
				(s) => step(s, IDLE_INPUTS),
				withBall(aPitch(), { pos: FAR_FROM_PLAYERS, vel: { x: 30, y: 17 } })
			);
		expect(run()).toEqual(run());
	});
});
