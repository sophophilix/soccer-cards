import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { createRandom } from '../random.ts';
import type { Random } from '../random.ts';
import { aCard } from '../testing/cards.ts';
import {
	KEEPER_BOX_DEPTH,
	SAVE_REACH_MAX,
	TACKLE_COOLDOWN_STEPS,
	saveReach,
	tackleChance
} from './defend.ts';
import { GOAL_WIDTH, IDLE_INPUTS, PITCH_WIDTH, createPitch, step } from './pitch.ts';
import type { PitchInputs, PitchState, Side } from './pitch.ts';

const MID = PITCH_WIDTH / 2;
const STILL = { x: 0, y: 0 };
const HOME_KEEPER_STILL: PitchInputs = { ...IDLE_INPUTS, home: { player: 0, direction: STILL } };

const aSide = (prefix: string, defence = 50, overall = 50): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK', overall }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`), defence }))
];

const aPitch = (awayDefence = 50, homeKeeperOverall = 50): PitchState => {
	const result = createPitch(aSide('h', 50, homeKeeperOverall), aSide('a', awayDefence));
	if (!result.ok) throw new Error(result.reason);
	return result.value;
};

/** Home player 1 carries the ball at the centre, with away player 1 beside it, or 2 too. */
const underTackle = (awayDefence = 50, rivalNear = false): PitchState => {
	const state = aPitch(awayDefence);
	const away = state.players.away.map((p, i) => {
		if (i === 1) return { ...p, pos: { x: 51, y: MID } };
		if (i === 2 && rivalNear) return { ...p, pos: { x: 49, y: MID } };
		return i >= 2 ? { ...p, pos: { x: 90, y: 5 } } : p;
	});
	const home = state.players.home.map((p, i) => (i === 1 ? { ...p, pos: { x: 50, y: MID } } : p));
	return {
		...state,
		players: { home, away },
		ball: { ...state.ball, carrier: { side: 'home', index: 1 } }
	};
};

const stubRandom = (outcome: boolean): { random: Random; calls: () => number } => {
	let count = 0;
	const random: Random = {
		nextInt: (min) => min,
		sample: (items, n) => items.slice(0, n),
		chance: () => {
			count += 1;
			return outcome;
		}
	};
	return { random, calls: () => count };
};

const stepsOf = (
	state: PitchState,
	count: number,
	inputs: PitchInputs = IDLE_INPUTS,
	random?: Random
): PitchState =>
	Array.from({ length: count }).reduce<PitchState>((now) => step(now, inputs, random), state);

const tacklesWon = (defence: number): number =>
	Array.from({ length: 200 }, (_, seed) =>
		step(underTackle(defence), IDLE_INPUTS, createRandom(seed))
	).filter((after) => after.ball.carrier?.side === 'away').length;

/** A shot at the home goal by `by`, at height `y`, past a home keeper standing at (4, 26). */
const shotAt = (y: number, by: Side, keeperOverall: number): PitchState => {
	const state = aPitch(50, keeperOverall);
	const home = state.players.home.map((p, i) => (i === 0 ? { ...p, pos: { x: 4, y: 26 } } : p));
	return {
		...state,
		players: { ...state.players, home },
		ball: { pos: { x: 6, y }, vel: { x: -60, y: 0 }, carrier: null, kicker: null, kickedBy: by }
	};
};

const KEEPER_Y = 26;

describe('tackles', () => {
	it('wins the ball far more often at defence 99 than at 1 over the same seeds', () => {
		expect(tacklesWon(99) - tacklesWon(1)).toBeGreaterThan(60);
	});

	it('gives the tackler the ball when the tackle is won', () => {
		const after = step(underTackle(), IDLE_INPUTS, stubRandom(true).random);
		expect(after.ball.carrier).toEqual({ side: 'away', index: 1 });
	});

	it('leaves the carrier with the ball when the tackle is lost', () => {
		const after = step(underTackle(), IDLE_INPUTS, stubRandom(false).random);
		expect(after.ball.carrier).toEqual({ side: 'home', index: 1 });
	});

	it('lets the nearer tackler try, and the lower index when they are level', () => {
		const after = step(underTackle(50, true), IDLE_INPUTS, stubRandom(false).random);
		expect(after.players.away.map((p) => p.tackleWait)).toEqual([
			0,
			TACKLE_COOLDOWN_STEPS,
			0,
			0,
			0
		]);
	});

	it('bars the same tackler from trying again until the cooldown ends', () => {
		const stub = stubRandom(false);
		const waiting = stepsOf(underTackle(), TACKLE_COOLDOWN_STEPS, IDLE_INPUTS, stub.random);
		expect(stub.calls()).toBe(1);
		stepsOf(waiting, 1, IDLE_INPUTS, stub.random);
		expect(stub.calls()).toBe(2);
	});

	it('never tries a tackle with a goalkeeper', () => {
		const state = underTackle();
		const away = state.players.away.map((p, i) => {
			if (i === 0) return { ...p, pos: { x: 51, y: MID } };
			return i > 0 ? { ...p, pos: { x: 90, y: 5 } } : p;
		});
		const stub = stubRandom(true);
		step({ ...state, players: { ...state.players, away } }, IDLE_INPUTS, stub.random);
		expect(stub.calls()).toBe(0);
	});
});

describe('goalkeepers', () => {
	it('saves a shot just inside full reach, and it bounces back out', () => {
		const after = stepsOf(
			shotAt(KEEPER_Y + SAVE_REACH_MAX - 0.5, 'away', 99),
			12,
			HOME_KEEPER_STILL
		);
		expect(after.score).toEqual({ home: 0, away: 0 });
		expect(after.ball.vel.x).toBeGreaterThan(0);
	});

	it('lets in a shot just past full reach', () => {
		const after = stepsOf(
			shotAt(KEEPER_Y + SAVE_REACH_MAX + 0.5, 'away', 99),
			12,
			HOME_KEEPER_STILL
		);
		expect(after.score.away).toBe(1);
	});

	it('reaches less far at a low overall', () => {
		const after = stepsOf(
			shotAt(KEEPER_Y + SAVE_REACH_MAX - 0.5, 'away', 1),
			12,
			HOME_KEEPER_STILL
		);
		expect(after.score.away).toBe(1);
	});

	it('never saves a ball its own side kicked', () => {
		const after = stepsOf(shotAt(KEEPER_Y + SAVE_REACH_MAX - 1, 'home', 99), 12, HOME_KEEPER_STILL);
		expect(after.score.away).toBe(1);
	});

	it('stays in the box when the child drives it out', () => {
		const out: PitchInputs = { ...IDLE_INPUTS, home: { player: 0, direction: { x: 1, y: 1 } } };
		const keeper = stepsOf(aPitch(), 300, out).players.home[0];
		expect(keeper?.pos.x).toBeLessThanOrEqual(KEEPER_BOX_DEPTH + 1.5);
		expect(keeper?.pos.y).toBeLessThanOrEqual(MID + GOAL_WIDTH / 2);
	});

	it('moves towards the ball line by itself', () => {
		const state = aPitch();
		const loose = { ...state, ball: { ...state.ball, pos: { x: 30, y: 38 } } };
		expect(stepsOf(loose, 20).players.home[0]?.pos.y).toBeGreaterThan(MID);
	});
});

describe('ratings', () => {
	it('rise from the low bound to the high bound', () => {
		expect(tackleChance(99)).toBeGreaterThan(tackleChance(1));
		expect(saveReach(99)).toBe(SAVE_REACH_MAX);
	});
});
