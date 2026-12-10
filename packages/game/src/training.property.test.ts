import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
	MAX_RATING_BONUS,
	RATING_NAMES,
	TRAINING_POINTS_PER_COIN,
	TRAINING_SESSIONS,
	toCardId,
	trainCard
} from './index.ts';
import { aCard } from './testing/cards.ts';
import { aPlayerState } from './testing/state.ts';

const rounds = fc.array(
	fc.record({
		isKeeper: fc.boolean(),
		session: fc.constantFrom(...TRAINING_SESSIONS.map((session) => session.id)),
		points: fc.integer({ min: 0, max: 10 })
	}),
	{ maxLength: 40 }
);

describe('trainCard properties', () => {
	it('pays coins that, with the carried points, equal the points played', () => {
		fc.assert(
			fc.property(rounds, (list) => {
				const outfield = aCard({ id: toCardId('a'), position: 'FW' });
				const keeper = aCard({ id: toCardId('b'), position: 'GK' });
				let state = aPlayerState({
					collection: { a: 1, b: 1 },
					favourites: [outfield.id, keeper.id]
				});
				let played = 0;
				for (const round of list) {
					const card = round.isKeeper ? keeper : outfield;
					const result = trainCard(state, { card, sessionId: round.session, points: round.points });
					if (!result.ok) {
						return false;
					}
					state = result.value.state;
					played += round.points;
				}
				const carried = state.trainingPointsTowardsCoin;
				return (
					state.coins * TRAINING_POINTS_PER_COIN + carried === played &&
					carried >= 0 &&
					carried < TRAINING_POINTS_PER_COIN
				);
			})
		);
		expect(true).toBe(true);
	});

	it('never lifts a bonus above the maximum and never lowers one', () => {
		fc.assert(
			fc.property(rounds, (list) => {
				const card = aCard({ id: toCardId('a'), position: 'FW' });
				let state = aPlayerState({ collection: { a: 1 }, favourites: [card.id] });
				for (const round of list) {
					const before = state.training[card.id]?.bonus ?? {};
					const result = trainCard(state, { card, sessionId: round.session, points: round.points });
					if (!result.ok) {
						return false;
					}
					state = result.value.state;
					const after = state.training[card.id]?.bonus ?? {};
					for (const name of RATING_NAMES) {
						const now = after[name] ?? 0;
						if (now > MAX_RATING_BONUS || now < (before[name] ?? 0)) {
							return false;
						}
					}
				}
				return true;
			})
		);
		expect(true).toBe(true);
	});
});
