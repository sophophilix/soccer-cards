import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import { createRandom } from '../random.ts';
import { aCard } from '../testing/cards.ts';
import {
	SAVE_REACH_MAX,
	SAVE_REACH_MIN,
	TACKLE_CHANCE_MAX,
	TACKLE_CHANCE_MIN,
	saveReach,
	tackleChance
} from './defend.ts';
import { IDLE_INPUTS, createPitch, step } from './pitch.ts';
import type { PitchState } from './pitch.ts';

const rating = fc.integer({ min: 1, max: 99 });
const seed = fc.integer({ min: 0, max: 2 ** 31 });

const tackleScene = (defence: number): PitchState => {
	const side = (prefix: string, d: number) => [
		aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
		...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`), defence: d }))
	];
	const result = createPitch(side('h', 50), side('a', defence));
	if (!result.ok) throw new Error(result.reason);
	const { players, ball } = result.value;
	return {
		...result.value,
		players: {
			home: players.home.map((p, i) => (i === 1 ? { ...p, pos: { x: 50, y: 30 } } : p)),
			away: players.away.map((p, i) => (i === 1 ? { ...p, pos: { x: 51, y: 30 } } : p))
		},
		ball: { ...ball, carrier: { side: 'home', index: 1 } }
	};
};

describe('defend properties', () => {
	it('keeps the tackle chance inside its bounds for any defence', () => {
		fc.assert(
			fc.property(rating, (defence) => {
				expect(tackleChance(defence)).toBeGreaterThanOrEqual(TACKLE_CHANCE_MIN);
				expect(tackleChance(defence)).toBeLessThanOrEqual(TACKLE_CHANCE_MAX);
			})
		);
	});

	it('keeps the save reach inside its bounds for any overall', () => {
		fc.assert(
			fc.property(rating, (overall) => {
				expect(saveReach(overall)).toBeGreaterThanOrEqual(SAVE_REACH_MIN);
				expect(saveReach(overall)).toBeLessThanOrEqual(SAVE_REACH_MAX);
			})
		);
	});

	it('gives equal states for the same seed and inputs', () => {
		fc.assert(
			fc.property(rating, seed, (defence, s) => {
				const state = tackleScene(defence);
				expect(step(state, IDLE_INPUTS, createRandom(s))).toEqual(
					step(state, IDLE_INPUTS, createRandom(s))
				);
			})
		);
	});
});
