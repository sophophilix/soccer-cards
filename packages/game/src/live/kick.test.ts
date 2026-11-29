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
	passVelocity,
	shotVelocity
} from './kick.ts';
import type { GoalMouth, KickAction, Kicker } from './kick.ts';
import { IDLE_INPUTS, createPitch, step } from './pitch.ts';
import type { PitchInputs, PitchState, Side, Vec } from './pitch.ts';

const aSide = (prefix: string): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) =>
		aCard({ id: toCardId(`${prefix}-${String(n)}`), control: 99, attack: 99 })
	)
];

/** Home player 1 carries the ball at (50, 30) facing the given way. Everyone else is parked. */
const aCarry = (
	facing: Vec,
	mates: Partial<Record<number, Vec>> = {},
	side: Side = 'home'
): PitchState => {
	const result = createPitch(aSide('h'), aSide('a'));
	if (!result.ok) throw new Error(result.reason);
	const home = result.value.players.home.map((p, i) =>
		i === 1
			? { ...p, pos: { x: 50, y: 30 }, facing }
			: { ...p, pos: mates[i] ?? { x: 10 + i, y: 58 } }
	);
	const away = result.value.players.away.map((p, i) => ({ ...p, pos: { x: 90 - i, y: 2 } }));
	const carrier = { side, index: 1 };
	const holder = { home, away }[side][1];
	return {
		...result.value,
		players: { home, away },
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
		expect(play(state, doing('pass'), 120).ball.carrier).toEqual({ side: 'home', index: 2 });
	});

	it('leaves the carrier the way they face when every teammate is behind', () => {
		const state = aCarry({ x: 1, y: 0 }, { 2: { x: 20, y: 30 }, 3: { x: 10, y: 20 } });
		const next = step(state, doing('pass'), createRandom(1));
		expect(next.ball.carrier).toBeNull();
		expect(next.ball.vel.x).toBeGreaterThan(PASS_SPEED * 0.9);
	});

	it('goes towards the goal the side attacks when the carrier has never moved', () => {
		expect(step(aCarry({ x: 0, y: 0 }), doing('pass')).ball.vel).toEqual({ x: PASS_SPEED, y: 0 });
		const away = step(aCarry({ x: 0, y: 0 }, {}, 'away'), doing('pass', 1, 'away'));
		expect(away.ball.vel.x).toBeLessThan(0);
	});
});

describe('a shot', () => {
	it('heads for the goal and scores', () => {
		// The shot is taken at once, then the away keeper is held in its box, out of reach.
		const shot = step(aCarry({ x: 1, y: 0 }), doing('shoot'), createRandom(1));
		const heldKeeper: PitchInputs = {
			...IDLE_INPUTS,
			away: { player: 0, direction: { x: 0, y: 0 } }
		};
		const after = Array.from({ length: 200 }).reduce<PitchState>(
			(state) => step(state, heldKeeper),
			shot
		);
		expect(after.score).toEqual({ home: 1, away: 0 });
	});

	it('is faster than a pass and inside the shot bounds', () => {
		const { vel } = step(aCarry({ x: 1, y: 0 }), doing('shoot'), createRandom(3)).ball;
		const speed = Math.hypot(vel.x, vel.y);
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
	});
});

describe('who can kick', () => {
	it('ignores an action from a player who does not carry the ball', () => {
		const next = step(aCarry({ x: 1, y: 0 }), doing('shoot', 2), createRandom(1));
		expect(next.ball.carrier).toEqual({ side: 'home', index: 1 });
		expect(next.ball.vel).toEqual({ x: 0, y: 0 });
	});
});

describe('the kicker after a kick', () => {
	it('cannot take the ball back for the cooldown, then can', () => {
		const { ball, ...rest } = aCarry({ x: 1, y: 0 });
		const by = { side: 'home', index: 1 } as const;
		const feet: PitchState = {
			...rest,
			ball: { ...ball, carrier: null, kicker: { by, stepsLeft: 3 } }
		};
		const afterThree = play(feet, IDLE_INPUTS, 3);
		expect(afterThree.ball.carrier).toBeNull();
		expect(play(feet, IDLE_INPUTS, 4).ball.carrier).toEqual(by);
	});

	it('starts the cooldown with the kick', () => {
		const next = step(aCarry({ x: 1, y: 0 }), doing('pass'));
		expect(next.ball.kicker).toEqual({
			by: { side: 'home', index: 1 },
			stepsLeft: KICK_COOLDOWN_STEPS
		});
	});
});

const GOAL: GoalMouth = { x: 100, centreY: 30, halfWidth: 5 };
const aKicker = (rating: number): Kicker => ({
	pos: { x: 50, y: 30 },
	facing: { x: 1, y: 0 },
	control: rating,
	attack: rating
});
const SEEDS = Array.from({ length: 50 }, (_, n) => n + 1);
const widestStray = (strays: readonly (() => { x: number; y: number })[]): number =>
	Math.max(...strays.map((velocity) => Math.abs(Math.atan2(velocity().y, velocity().x))));

describe('a pass with two teammates in front', () => {
	it('goes to the one nearer the way the carrier faces', () => {
		const nearer = { x: 80, y: 32 };
		const further = { x: 80, y: 50 };
		const velocity = passVelocity(aKicker(50), [further, nearer], GOAL, undefined);
		const length = Math.hypot(nearer.x - 50, nearer.y - 30);
		expect(velocity.x).toBeCloseTo((PASS_SPEED * (nearer.x - 50)) / length);
		expect(velocity.y).toBeCloseTo((PASS_SPEED * (nearer.y - 30)) / length);
	});
});

describe('the spread of a kick', () => {
	it('is wider for a pass at control 1 than at control 99', () => {
		const at = (rating: number): number =>
			widestStray(SEEDS.map((s) => () => passVelocity(aKicker(rating), [], GOAL, createRandom(s))));
		expect(at(1)).toBeGreaterThan(at(99));
	});

	it('is wider for a shot at attack 1 than at attack 99', () => {
		const at = (rating: number): number =>
			widestStray(SEEDS.map((s) => () => shotVelocity(aKicker(rating), GOAL, createRandom(s))));
		expect(at(1)).toBeGreaterThan(at(99));
	});

	it('is zero for a pass and a shot with no generator', () => {
		expect(passVelocity(aKicker(1), [], GOAL, undefined).y).toBe(0);
		expect(shotVelocity(aKicker(1), GOAL, undefined).y).toBe(0);
	});
});
