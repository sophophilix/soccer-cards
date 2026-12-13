import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { playStatsFromRatings, withRatingBonus } from './play-stats.ts';
import type { PlayRatings } from './play-stats.ts';
import { RATING_NAMES } from './state.ts';
import { aCard } from './testing/cards.ts';

const rating = fc.integer({ min: 1, max: 99 });
const ratings: fc.Arbitrary<PlayRatings> = fc.oneof(
	fc.record({
		kind: fc.constant('outfield' as const),
		pace: rating,
		shooting: rating,
		passing: rating,
		dribbling: rating,
		defending: rating,
		physical: rating
	}),
	fc.record({
		kind: fc.constant('goalkeeper' as const),
		diving: rating,
		handling: rating,
		kicking: rating,
		reflexes: rating,
		speed: rating,
		positioning: rating
	})
);
const bonus = fc.dictionary(fc.constantFrom(...RATING_NAMES), fc.integer({ min: 1, max: 5 }));

describe('play stat properties', () => {
	it('never lowers a stat when a bonus is added', () => {
		fc.assert(
			fc.property(ratings, bonus, (base, extra) => {
				const plain = playStatsFromRatings(base);
				const card = withRatingBonus(aCard(), base, extra);
				expect(card.attack).toBeGreaterThanOrEqual(plain.attack);
				expect(card.defence).toBeGreaterThanOrEqual(plain.defence);
				expect(card.control).toBeGreaterThanOrEqual(plain.control);
			})
		);
	});

	it('keeps every stat from 1 to 99', () => {
		fc.assert(
			fc.property(ratings, bonus, (base, extra) => {
				const card = withRatingBonus(aCard(), base, extra);
				for (const stat of [card.attack, card.defence, card.control]) {
					expect(stat).toBeGreaterThanOrEqual(1);
					expect(stat).toBeLessThanOrEqual(99);
				}
			})
		);
	});
});
