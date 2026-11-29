import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { createRandom } from '../random.ts';
import { aCard } from '../testing/cards.ts';
import {
	PASS_SPEED,
	PASS_SPREAD_AT_MIN,
	SHOT_SPEED_MAX,
	SHOT_SPEED_MIN,
	SHOT_SPREAD_AT_MIN
} from './kick.ts';
import type { KickAction } from './kick.ts';
import { IDLE_INPUTS, createPitch, step } from './pitch.ts';
import type { PitchInputs, PitchState } from './pitch.ts';

const rating = fc.integer({ min: 1, max: 99 });
const seed = fc.integer({ min: 0, max: 2 ** 31 });
const kind = fc.constantFrom<KickAction>('pass', 'shoot');
const SLACK = 1e-9;

const side = (prefix: string, control: number, attack: number): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`), control, attack }))
];

/** Home player 1 carries the ball at the kick-off spot, facing the goal. */
const carrying = (control: number, attack: number): PitchState => {
	const result = createPitch(side('h', control, attack), side('a', 50, 50));
	if (!result.ok) throw new Error(result.reason);
	const home = result.value.players.home.map((player, index) => ({
		...player,
		pos: index === 1 ? { x: 50, y: 30 } : { x: 10, y: 10 + index },
		facing: { x: 1, y: 0 }
	}));
	return {
		...result.value,
		players: { ...result.value.players, home },
		ball: {
			pos: { x: 50, y: 30 },
			vel: { x: 0, y: 0 },
			carrier: { side: 'home', index: 1 },
			kicker: null
		}
	};
};

const kicking = (action: KickAction): PitchInputs => ({
	...IDLE_INPUTS,
	home: { player: 1, direction: { x: 0, y: 0 }, action }
});

describe('kick properties', () => {
	it('keeps the ball speed inside the bounds for any ratings and seed', () => {
		fc.assert(
			fc.property(rating, rating, seed, kind, (control, attack, s, action) => {
				const { vel } = step(carrying(control, attack), kicking(action), createRandom(s)).ball;
				const speed = Math.hypot(vel.x, vel.y);
				if (action === 'pass') expect(speed).toBeCloseTo(PASS_SPEED, 9);
				else {
					expect(speed).toBeGreaterThanOrEqual(SHOT_SPEED_MIN - SLACK);
					expect(speed).toBeLessThanOrEqual(SHOT_SPEED_MAX + SLACK);
				}
			})
		);
	});

	it('strays no further than the widest spread from the true line', () => {
		fc.assert(
			fc.property(rating, rating, seed, kind, (control, attack, s, action) => {
				const { vel } = step(carrying(control, attack), kicking(action), createRandom(s)).ball;
				const widest = action === 'pass' ? PASS_SPREAD_AT_MIN : SHOT_SPREAD_AT_MIN;
				expect(Math.abs(Math.atan2(vel.y, vel.x))).toBeLessThanOrEqual(widest + SLACK);
			})
		);
	});

	it('gives equal states for the same seed and inputs', () => {
		fc.assert(
			fc.property(rating, rating, seed, kind, (control, attack, s, action) => {
				const run = (): PitchState => {
					const random = createRandom(s);
					return Array.from({ length: 40 }).reduce<PitchState>(
						(state, _, n) => step(state, n === 0 ? kicking(action) : IDLE_INPUTS, random),
						carrying(control, attack)
					);
				};
				expect(run()).toEqual(run());
			})
		);
	});
});
