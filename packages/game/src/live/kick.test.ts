import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { createRandom } from '../random.ts';
import { aCard } from '../testing/cards.ts';
import {
	KICK_COOLDOWN_STEPS,
	PASS_SPEED,
	SHOT_SPEED_MAX,
	SHOT_SPEED_MIN,
	spreadFor,
	PASS_SPREAD_AT_MAX,
	PASS_SPREAD_AT_MIN
} from './kick.ts';
import type { KickAction } from './kick.ts';
import { IDLE_INPUTS, PITCH_LENGTH, createPitch, step } from './pitch.ts';
import type { PitchInputs, PitchState, Side, Vec } from './pitch.ts';

const aSide = (prefix: string): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) =>
		aCard({ id: toCardId(`${prefix}-${String(n)}`), control: 99, attack: 99 })
	)
];

const CARRIER = { side: 'home', index: 1 } as const;
const PARKED: readonly Vec[] = [
	{ x: 10, y: 58 },
	{ x: 20, y: 58 },
	{ x: 30, y: 58 },
	{ x: 40, y: 58 },
	{ x: 50, y: 58 }
];

/** Home player 1 carries the ball at (50, 30) facing the given way. Everyone else is parked. */
const aCarry = (
	facing: Vec,
	mates: Partial<Record<number, Vec>> = {},
	side: Side = 'home'
): PitchState => {
	const result = createPitch(aSide('h'), aSide('a'));
	if (!result.ok) throw new Error(result.reason);
	const parked = (players: PitchState['players']['home']): PitchState['players']['home'] =>
		players.map((p, i) => ({ ...p, pos: PARKED[i] ?? p.pos, facing: { x: 0, y: 0 } }));
	const home = parked(result.value.players.home).map((p, i) =>
		i === CARRIER.index ? { ...p, pos: { x: 50, y: 30 }, facing } : { ...p, pos: mates[i] ?? p.pos }
	);
	const away = parked(result.value.players.away).map((p, i) => ({
		...p,
		pos: { x: 90 - i, y: 2 }
	}));
	const carrier = side === 'home' ? CARRIER : { side, index: 1 };
	const players = { home, away };
	const holder = players[carrier.side][carrier.index];
	return {
		...result.value,
		players,
		ball: { pos: holder?.pos ?? { x: 0, y: 0 }, vel: { x: 0, y: 0 }, carrier, kicker: null }
	};
};

const doing = (action: KickAction, player = 1, side: Side = 'home'): PitchInputs => ({
	...IDLE_INPUTS,
	[side]: { player, direction: { x: 0, y: 0 }, action }
});

const play = (from: PitchState, inputs: PitchInputs, steps: number, seed = 1): PitchState => {
	const random = createRandom(seed);
	return Array.from({ length: steps }).reduce<PitchState>(
		(state, _, n) => step(state, n === 0 ? inputs : IDLE_INPUTS, random),
		from
	);
};

describe('a pass', () => {
	it('reaches the teammate in front, not the one behind', () => {
		const state = aCarry({ x: 1, y: 0 }, { 2: { x: 80, y: 30 }, 3: { x: 20, y: 30 } });
		const after = play(state, doing('pass'), 120);
		expect(after.ball.carrier).toEqual({ side: 'home', index: 2 });
	});

	it('picks the teammate nearest the way the carrier faces', () => {
		const state = aCarry({ x: 1, y: 0 }, { 2: { x: 80, y: 50 }, 3: { x: 80, y: 31 } });
		expect(play(state, doing('pass'), 120).ball.carrier).toEqual({ side: 'home', index: 3 });
	});

	it('leaves the carrier the way they face when every teammate is behind', () => {
		const state = aCarry({ x: 1, y: 0 }, { 2: { x: 20, y: 30 }, 3: { x: 10, y: 20 } });
		const next = step(state, doing('pass'), createRandom(1));
		expect(next.ball.carrier).toBeNull();
		expect(next.ball.vel.x).toBeGreaterThan(PASS_SPEED * 0.9);
	});

	it('goes towards the goal the side attacks when the carrier has never moved', () => {
		const home = step(aCarry({ x: 0, y: 0 }), doing('pass'));
		expect(home.ball.vel).toEqual({ x: PASS_SPEED, y: 0 });
		const away = step(aCarry({ x: 0, y: 0 }, {}, 'away'), doing('pass', 1, 'away'));
		expect(away.ball.vel.x).toBeLessThan(0);
	});

	it('strays further for a low control than for a high one', () => {
		expect(spreadFor(1, PASS_SPREAD_AT_MIN, PASS_SPREAD_AT_MAX)).toBe(PASS_SPREAD_AT_MIN);
		expect(spreadFor(99, PASS_SPREAD_AT_MIN, PASS_SPREAD_AT_MAX)).toBeCloseTo(
			PASS_SPREAD_AT_MAX,
			9
		);
		expect(spreadFor(50, PASS_SPREAD_AT_MIN, PASS_SPREAD_AT_MAX)).toBeLessThan(PASS_SPREAD_AT_MIN);
	});
});

describe('a shot', () => {
	it('heads for the goal and scores', () => {
		const state = aCarry({ x: 1, y: 0 }, {}, 'home');
		const after = play(state, doing('shoot'), 200);
		expect(after.score).toEqual({ home: 1, away: 0 });
	});

	it('is faster than a pass and inside the shot bounds', () => {
		const state = aCarry({ x: 1, y: 0 });
		const speed = Math.hypot(
			step(state, doing('shoot'), createRandom(3)).ball.vel.x,
			step(state, doing('shoot'), createRandom(3)).ball.vel.y
		);
		expect(speed).toBeGreaterThan(PASS_SPEED);
		expect(speed).toBeGreaterThanOrEqual(SHOT_SPEED_MIN);
		expect(speed).toBeLessThanOrEqual(SHOT_SPEED_MAX);
	});

	it('is aimed across the goal mouth by the way the carrier faces', () => {
		const high = step(aCarry({ x: 1, y: -1 }), doing('shoot'));
		const low = step(aCarry({ x: 1, y: 1 }), doing('shoot'));
		expect(high.ball.vel.y).toBeLessThan(0);
		expect(low.ball.vel.y).toBeGreaterThan(0);
	});

	it('goes straight at the goal when the carrier has never moved', () => {
		const next = step(aCarry({ x: 0, y: 0 }), doing('shoot'));
		expect(next.ball.vel.y).toBeCloseTo(0, 9);
		expect(next.ball.vel.x).toBeGreaterThan(0);
		expect(next.ball.pos.x).toBeLessThan(PITCH_LENGTH);
	});
});

describe('who can kick', () => {
	it('ignores an action from a player who does not carry the ball', () => {
		const state = aCarry({ x: 1, y: 0 });
		const next = step(state, doing('shoot', 2), createRandom(1));
		expect(next.ball.carrier).toEqual(CARRIER);
		expect(next.ball.vel).toEqual({ x: 0, y: 0 });
	});

	it('ignores an action from the other side', () => {
		const state = aCarry({ x: 1, y: 0 });
		const next = step(state, doing('pass', 1, 'away'), createRandom(1));
		expect(next.ball.carrier).toEqual(CARRIER);
	});

	it('keeps carrying when the action is none', () => {
		const next = step(aCarry({ x: 1, y: 0 }), doing('none'), createRandom(1));
		expect(next.ball.carrier).toEqual(CARRIER);
	});
});

describe('the kicker after a kick', () => {
	it('cannot take the ball back for the cooldown, then can', () => {
		const state = aCarry({ x: 1, y: 0 });
		const feet = {
			...state,
			ball: { ...state.ball, carrier: null, kicker: { by: CARRIER, stepsLeft: 3 } }
		};
		const afterThree = play(feet, IDLE_INPUTS, 3);
		expect(afterThree.ball.carrier).toBeNull();
		expect(afterThree.ball.kicker).toBeNull();
		expect(play(feet, IDLE_INPUTS, 4).ball.carrier).toEqual(CARRIER);
	});

	it('starts the cooldown with the kick', () => {
		const next = step(aCarry({ x: 1, y: 0 }), doing('pass'));
		expect(next.ball.kicker).toEqual({ by: CARRIER, stepsLeft: KICK_COOLDOWN_STEPS });
	});
});
