import { describe, expect, it } from 'vitest';
import { TRAINING_SESSIONS, ratingBonus, toCardId, trainCard } from './index.ts';
import type { Card, PlayerState, RatingName, TrainingResult } from './index.ts';
import { aCard } from './testing/cards.ts';
import { aPlayerState } from './testing/state.ts';

const OUTFIELD = aCard({ id: toCardId('rare-1'), position: 'FW' });
const KEEPER = aCard({ id: toCardId('rare-2'), position: 'GK' });

const ownedState = (overrides: Partial<PlayerState> = {}): PlayerState =>
	aPlayerState({
		collection: { [OUTFIELD.id]: 1, [KEEPER.id]: 1 },
		favourites: [OUTFIELD.id, KEEPER.id],
		...overrides
	});
const train = (
	state: PlayerState,
	card: Card,
	sessionId: string,
	points: number
): TrainingResult => trainCard(state, { card, sessionId, points });
const valueOf = (result: TrainingResult): Extract<TrainingResult, { ok: true }>['value'] => {
	if (!result.ok) {
		throw new Error(`refused: ${result.reason}`);
	}
	return result.value;
};

const ROWS: readonly [string, readonly RatingName[], readonly RatingName[]][] = [
	['shooting', ['shooting'], ['kicking']],
	['goalkeeping', ['defending'], ['diving', 'reflexes']],
	['dribbling', ['pace', 'dribbling'], ['handling']],
	['juggling', ['passing'], ['positioning']]
];

describe('TRAINING_SESSIONS', () => {
	it.each(ROWS)('lists the %s session with its ratings', (id, outfield, goalkeeper) => {
		expect(TRAINING_SESSIONS.find((session) => session.id === id)).toEqual({
			id,
			outfield,
			goalkeeper
		});
	});
});

describe('trainCard', () => {
	it.each(ROWS)('raises the %s ratings of an outfield card on a level', (id, outfield) => {
		const state = ownedState();

		const { state: next } = valueOf(train(state, OUTFIELD, id, 10));

		expect(Object.keys(ratingBonus(next, OUTFIELD.id)).sort()).toEqual([...outfield].sort());
	});

	it.each(ROWS)('raises the %s ratings of a goalkeeper on a level', (id, _outfield, goalkeeper) => {
		const state = ownedState();

		const { state: next } = valueOf(train(state, KEEPER, id, 10));

		expect(Object.keys(ratingBonus(next, KEEPER.id)).sort()).toEqual([...goalkeeper].sort());
	});

	it('fills the bar without a level for fewer points than a level', () => {
		const result = valueOf(train(ownedState(), OUTFIELD, 'shooting', 4));

		expect(result).toMatchObject({ coins: 0, levelUp: false, fullyTrained: false });
		expect(result.state.training[OUTFIELD.id]).toEqual({ points: 4, level: 0, bonus: {} });
	});

	it('keeps the rest when the points cross the bar', () => {
		const state = ownedState({
			training: { [OUTFIELD.id]: { points: 7, level: 2, bonus: { shooting: 2 } } }
		});

		const result = valueOf(train(state, OUTFIELD, 'shooting', 6));

		expect(result.levelUp).toBe(true);
		expect(result.state.training[OUTFIELD.id]).toEqual({
			points: 3,
			level: 3,
			bonus: { shooting: 3 }
		});
	});

	it('pays a coin for 15 points and carries the rest', () => {
		const state = ownedState({ coins: 2, trainingPointsTowardsCoin: 10 });

		const result = valueOf(train(state, OUTFIELD, 'shooting', 8));

		expect(result.coins).toBe(1);
		expect(result.state.coins).toBe(3);
		expect(result.state.trainingPointsTowardsCoin).toBe(3);
	});

	it('still raises the level and pays when every rating is at +5', () => {
		const state = ownedState({
			trainingPointsTowardsCoin: 14,
			training: { [OUTFIELD.id]: { points: 5, level: 9, bonus: { shooting: 5 } } }
		});

		const result = valueOf(train(state, OUTFIELD, 'shooting', 10));

		expect(result).toMatchObject({ coins: 1, levelUp: true, fullyTrained: true });
		expect(result.state.training[OUTFIELD.id]).toEqual({
			points: 5,
			level: 10,
			bonus: { shooting: 5 }
		});
	});

	it('is not fully trained when only some of its ratings are at +5', () => {
		const state = ownedState({
			training: { [OUTFIELD.id]: { points: 0, level: 5, bonus: { pace: 5 } } }
		});

		const result = valueOf(train(state, OUTFIELD, 'dribbling', 10));

		expect(result.fullyTrained).toBe(false);
		expect(ratingBonus(result.state, OUTFIELD.id)).toEqual({ pace: 5, dribbling: 1 });
	});

	it('returns an equal state for 0 points', () => {
		const state = ownedState({ trainingPointsTowardsCoin: 6 });

		const result = valueOf(train(state, OUTFIELD, 'shooting', 0));

		expect(result).toEqual({ state, coins: 0, levelUp: false, fullyTrained: false });
	});

	it('does not change the state it was given', () => {
		const state = ownedState();

		train(state, OUTFIELD, 'shooting', 10);

		expect(state).toEqual(ownedState());
	});

	it('refuses a card the player does not own', () => {
		const state = ownedState({ collection: {} });

		expect(train(state, OUTFIELD, 'shooting', 5)).toEqual({ ok: false, reason: 'card-not-owned' });
	});

	it('refuses a card whose id is a built-in property name', () => {
		const card = aCard({ id: toCardId('constructor') });

		expect(train(ownedState(), card, 'shooting', 5)).toEqual({
			ok: false,
			reason: 'card-not-owned'
		});
	});

	it('refuses a card that is not a favourite', () => {
		const state = ownedState({ favourites: [] });

		expect(train(state, OUTFIELD, 'shooting', 5)).toEqual({
			ok: false,
			reason: 'not-a-favourite'
		});
	});

	it('refuses an unknown session', () => {
		expect(train(ownedState(), OUTFIELD, 'cooking', 5)).toEqual({
			ok: false,
			reason: 'unknown-session'
		});
	});

	it.each([-1, 11, 2.5, Number.NaN, Number.POSITIVE_INFINITY])(
		'refuses %s points',
		(points) => {
			expect(train(ownedState(), OUTFIELD, 'shooting', points)).toEqual({
				ok: false,
				reason: 'invalid-points'
			});
		}
	);
});

describe('ratingBonus', () => {
	it('is empty for a card never trained', () => {
		expect(ratingBonus(ownedState(), OUTFIELD.id)).toEqual({});
	});

	it('is empty for a card whose id is a built-in property name', () => {
		expect(ratingBonus(ownedState(), toCardId('constructor'))).toEqual({});
	});
});
