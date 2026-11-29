import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { createRandom } from '../random.ts';
import { aCard } from '../testing/cards.ts';
import { PASS_SPEED, SHOT_SPEED_MAX, SHOT_SPEED_MIN, passVelocity, shotVelocity } from './kick.ts';
import type { GoalMouth, KickAction, Kicker } from './kick.ts';
import { IDLE_INPUTS, createPitch, step } from './pitch.ts';
import type { PitchInputs, PitchState } from './pitch.ts';

const rating = fc.integer({ min: 1, max: 99 });
const seed = fc.integer({ min: 0, max: 2 ** 31 });
const kind = fc.constantFrom<KickAction>('pass', 'shoot');
const SLACK = 1e-9;
const GOAL: GoalMouth = { x: 100, centreY: 30, halfWidth: 5 };
// The widest stray at a rating of 1 and of 99, from the spread table in kick.ts.
const PASS_WIDEST: readonly [number, number] = [0.35, 0.03];
const SHOT_WIDEST: readonly [number, number] = [0.3, 0.04];
const widestAt = ([atMin, atMax]: readonly [number, number], r: number): number =>
	atMin + ((atMax - atMin) * (r - 1)) / 98;
const aKicker = (r: number): Kicker => ({
	pos: { x: 50, y: 30 },
	facing: { x: 1, y: 0 },
	control: r,
	attack: r
});

const side = (prefix: string, control: number, attack: number): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`), control, attack }))
];

/** Home player 1 carries the ball. */
const carrying = (control: number, attack: number): PitchState => {
	const result = createPitch(side('h', control, attack), side('a', 50, 50));
	if (!result.ok) throw new Error(result.reason);
	const { ball } = result.value;
	return { ...result.value, ball: { ...ball, carrier: { side: 'home', index: 1 } } };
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
				const [min, max] =
					action === 'pass' ? [PASS_SPEED, PASS_SPEED] : [SHOT_SPEED_MIN, SHOT_SPEED_MAX];
				expect(speed).toBeGreaterThanOrEqual(min - SLACK);
				expect(speed).toBeLessThanOrEqual(max + SLACK);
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

	it('strays no further than the widest spread the rating allows', () => {
		fc.assert(
			fc.property(rating, seed, kind, (r, s, action) => {
				const random = createRandom(s);
				const vel =
					action === 'pass'
						? passVelocity(aKicker(r), [], GOAL, random)
						: shotVelocity(aKicker(r), GOAL, random);
				const widest = widestAt(action === 'pass' ? PASS_WIDEST : SHOT_WIDEST, r);
				expect(Math.abs(Math.atan2(vel.y, vel.x))).toBeLessThanOrEqual(widest + SLACK);
			})
		);
	});
});
