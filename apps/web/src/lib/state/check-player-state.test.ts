import { DIVISIONS, RATING_NAMES, createPlayerState, toCardId } from '@soccer-cards/game';
import type { PlayerState } from '@soccer-cards/game';
import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { checkPlayerState } from './check-player-state.ts';
import type { Migration } from './check-player-state.ts';

// Training entries for cards the collection holds, so a saved state can carry some.
const trainingEntry = fc.record({
	points: fc.integer({ min: 0, max: 9 }),
	level: fc.nat(50),
	bonus: fc.dictionary(fc.constantFrom(...RATING_NAMES), fc.integer({ min: 1, max: 5 }))
});
const trainingFor = (
	collection: PlayerState['collection']
): fc.Arbitrary<PlayerState['training']> => {
	const held = Object.entries(collection)
		.filter(([, copies]) => copies > 0)
		.map(([id]) => toCardId(id));
	return held.length === 0
		? fc.constant({})
		: fc
				.array(fc.tuple(fc.constantFrom(...held), trainingEntry))
				.map((entries) => Object.fromEntries(entries));
};

const aSavedState = (overrides: Readonly<Record<string, unknown>> = {}): unknown => ({
	...createPlayerState(),
	collection: { 'card-1': 2 },
	...overrides
});

describe('checkPlayerState', () => {
	test('accepts a state of the current version and gives it back unchanged', () => {
		expect(checkPlayerState(aSavedState())).toEqual({ ok: true, value: aSavedState() });
	});

	test.each([
		['a string', 'hello'],
		['null', null],
		['a list', [createPlayerState()]],
		['a number', 2],
		['a wrong type', aSavedState({ coins: '5' })],
		['a missing field', aSavedState({ losses: undefined })],
		['a negative count', aSavedState({ freePacks: -1 })],
		['a negative card count', aSavedState({ collection: { 'card-1': -1 } })],
		['a card count that is not whole', aSavedState({ collection: { 'card-1': 1.5 } })],
		['a collection that is a list', aSavedState({ collection: [1] })],
		['an unknown division', aSavedState({ division: 'division-9' })],
		['division wins that are not whole', aSavedState({ divisionWins: 0.5 })],
		['negative wins', aSavedState({ wins: -2 })],
		['a favourite that is not a card id', aSavedState({ favourites: [7] })],
		['an empty card id', aSavedState({ collection: { ' ': 1 } })],
		['a pending pack of an unknown kind', aSavedState({ pendingPack: { kind: 'x', cardIds: [] } })],
		['a pending pack with no cards', aSavedState({ pendingPack: { kind: 'jumbo' } })],
		['an older version with no migration', aSavedState({ version: 1 })],
		['points towards a coin above 14', aSavedState({ trainingPointsTowardsCoin: 15 })],
		['points towards a coin that are not whole', aSavedState({ trainingPointsTowardsCoin: 1.5 })],
		['no training', aSavedState({ training: undefined })],
		['training that is a list', aSavedState({ training: [] })]
	])('refuses %s', (_name, saved) => {
		expect(checkPlayerState(saved)).toEqual({ ok: false, reason: 'invalid' });
	});

	test('keeps a pending pack that is whole', () => {
		const pendingPack = { kind: 'standard', cardIds: ['card-1', 'card-2'] };

		expect(checkPlayerState(aSavedState({ pendingPack }))).toMatchObject({
			ok: true,
			value: { pendingPack }
		});
	});

	test('moves a version 2 save to version 3 and keeps every other field', () => {
		const rest = aSavedState({
			version: 2,
			coins: 9,
			favourites: ['card-1'],
			division: 'division-2',
			wins: 4,
			losses: 3
		}) as Record<string, unknown>;
		delete rest.training;
		delete rest.trainingPointsTowardsCoin;

		expect(checkPlayerState(rest)).toEqual({
			ok: true,
			value: { ...rest, version: 3, training: {}, trainingPointsTowardsCoin: 0 }
		});
	});

	test('reports a version newer than the game knows', () => {
		expect(checkPlayerState(aSavedState({ version: 4 }))).toEqual({
			ok: false,
			reason: 'newer-version'
		});
	});

	test('runs the migrations in order from an older version', () => {
		const migrations: Migration[] = [
			{ from: 1, migrate: (saved) => ({ ...saved, version: 2, coins: 7 }) },
			{ from: 0, migrate: (saved) => ({ ...saved, version: 1, wins: 4 }) },
			{ from: 2, migrate: (saved) => ({ ...saved, version: 3 }) }
		];

		expect(checkPlayerState(aSavedState({ version: 0 }), migrations)).toEqual({
			ok: true,
			value: aSavedState({ coins: 7, wins: 4 })
		});
	});

	test('refuses a migration that does not move up one version', () => {
		const migrations: Migration[] = [{ from: 1, migrate: (saved) => saved }];

		expect(checkPlayerState(aSavedState({ version: 1 }), migrations)).toEqual({
			ok: false,
			reason: 'invalid'
		});
	});

	test('passes any valid state unchanged', () => {
		const count = fc.nat(1000);
		const cardId = fc
			.string()
			.filter((text) => text.trim() !== '')
			.map(toCardId);
		const pendingPack = fc.record({
			kind: fc.constantFrom('standard', 'jumbo'),
			cardIds: fc.array(cardId)
		});
		const baseState = fc.record({
			version: fc.constant(3 as const),
			...{ freePacks: count, coins: count, divisionWins: count, wins: count, losses: count },
			collection: fc.array(fc.tuple(cardId, count)).map((entries) => Object.fromEntries(entries)),
			favourites: fc.array(cardId),
			pendingPack: fc.option(pendingPack),
			division: fc.constantFrom(...DIVISIONS.map((division) => division.id)),
			trainingPointsTowardsCoin: fc.nat(14)
		});
		const validState: fc.Arbitrary<PlayerState> = baseState.chain((state) =>
			trainingFor(state.collection).map((training) => ({ ...state, training }))
		);

		fc.assert(
			fc.property(validState, (state) => {
				// Through JSON, as a saved state comes back.
				expect(checkPlayerState(JSON.parse(JSON.stringify(state)))).toEqual({
					ok: true,
					value: state
				});
			}),
			{ seed: 20261120 }
		);
	});
});

describe('checkPlayerState training', () => {
	const trained = { points: 4, level: 2, bonus: { shooting: 3 } };
	const stateWith = (training: unknown): unknown => aSavedState({ training });
	const trainingOf = (saved: unknown): unknown =>
		(checkPlayerState(saved) as { value: PlayerState }).value.training;

	test('keeps a whole training entry for a card in the collection', () => {
		expect(trainingOf(stateWith({ 'card-1': trained }))).toEqual({ 'card-1': trained });
	});

	test.each(RATING_NAMES.map((name) => [name]))('knows the rating %s', (name) => {
		const entry = { ...trained, bonus: { [name]: 5 } };

		expect(trainingOf(stateWith({ 'card-1': entry }))).toEqual({ 'card-1': entry });
	});

	test.each([
		['points above 9', { ...trained, points: 10 }],
		['negative points', { ...trained, points: -1 }],
		['points that are not whole', { ...trained, points: 1.5 }],
		['a negative level', { ...trained, level: -1 }],
		['a level that is not whole', { ...trained, level: 0.5 }],
		['an unknown rating', { ...trained, bonus: { charm: 2 } }],
		['a bonus of 0', { ...trained, bonus: { shooting: 0 } }],
		['a bonus above 5', { ...trained, bonus: { shooting: 6 } }],
		['a bonus that is a fraction', { ...trained, bonus: { shooting: 1.5 } }],
		['a bonus that is a list', { ...trained, bonus: [1] }],
		['no bonus', { points: 1, level: 1 }]
	])('drops an entry with %s and keeps the rest of the save', (_name, entry) => {
		const withTwoCards = aSavedState({
			collection: { 'card-1': 1, 'card-2': 1 },
			training: { 'card-1': entry, 'card-2': trained }
		});

		expect(trainingOf(withTwoCards)).toEqual({ 'card-2': trained });
	});

	test('drops an entry for a card that is not in the collection', () => {
		expect(trainingOf(stateWith({ 'card-9': trained }))).toEqual({});
	});
});
