import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createPlayerState, toCardId } from '@soccer-cards/game';
import type { PlayerState } from '@soccer-cards/game';
import {
	browserStorage,
	clearPlayerStorage,
	createPlayerStore,
	STATE_KEY
} from '../../../lib/state/player-store.ts';
import FakeSession from './FakeSession.svelte';
import TrainingView from './TrainingView.svelte';

const SESSIONS = [
	{ id: 'shooting', name: 'Shooting', blurb: 'Take five shots.', component: FakeSession }
];

const RATINGS = { pace: 80, shooting: 70, passing: 60, dribbling: 75, defending: 40, physical: 65 };

function summary(id: string, overall: number, tier = 'BASE'): unknown {
	return {
		name: `players/${id}`,
		displayName: `Name ${id}`,
		state: 'ACTIVE',
		club: 'clubs/c0',
		nationalTeamCode: 'ENG',
		position: 'FORWARD',
		tier,
		cardNumber: 9,
		outfieldRatings: RATINGS,
		playStats: { attack: 70, defence: 60, control: 65, overall }
	};
}

/** Serves cards a (overall 70) and b (overall 80), plus the tiers a set needs. */
function serve(): void {
	vi.stubGlobal('fetch', (path: string) => {
		const body = path.endsWith('/clubs.json')
			? { clubs: [{ name: 'clubs/c0', displayName: 'Club 0' }] }
			: {
					players: [
						summary('a', 70),
						summary('b', 80),
						...['RARE', 'LEGEND', 'ICON'].map((tier) => summary(`x-${tier}`, 90, tier))
					]
				};
		return Promise.resolve(new Response(JSON.stringify(body)));
	});
}

function save(changes: Partial<PlayerState>): void {
	serve();
	const store = createPlayerStore(browserStorage);
	store.load();
	store.save({ ...createPlayerState(), collection: OWNED, ...changes });
}

const favourites = [toCardId('a'), toCardId('b')];
const OWNED = { [toCardId('a')]: 1, [toCardId('b')]: 1 };

beforeEach(() => {
	clearPlayerStorage(browserStorage);
});
afterEach(() => {
	vi.unstubAllGlobals();
});

test('says how to get a card to train when there are no favourites', async () => {
	save({});
	const screen = await render(TrainingView, { sessions: SESSIONS });

	await expect.element(screen.getByText('Make a card a favourite to train it.')).toBeVisible();
	await expect
		.element(screen.getByRole('link', { name: 'Go to Cards' }))
		.toHaveAttribute('href', '/cards');
});

test('lists the favourites, best overall first', async () => {
	save({ favourites });
	const screen = await render(TrainingView, { sessions: SESSIONS });

	const buttons = screen.getByRole('button', { name: /^Train / });
	await expect.element(buttons.first()).toHaveAccessibleName(/^Train Name b, level 0/);
	await expect.element(buttons.nth(1)).toHaveAccessibleName(/^Train Name a, level 0/);
});

test("shows a card's level, ratings, bar and a button for the session", async () => {
	save({
		favourites,
		training: { [toCardId('a')]: { points: 4, level: 2, bonus: { shooting: 2 } } }
	});
	const screen = await render(TrainingView, { sessions: SESSIONS });
	await screen.getByRole('button', { name: /^Train Name a/ }).click();

	await expect.element(screen.getByText('Level 2')).toBeVisible();
	await expect.element(screen.getByText('Shooting 70 +2')).toBeVisible();
	await expect
		.element(screen.getByRole('progressbar', { name: 'Training bar' }))
		.toHaveAttribute('aria-valuenow', '40');
	await expect.element(screen.getByRole('button', { name: /Shooting/ })).toBeVisible();
});

test('returns to the list when the card stops being a favourite in another tab', async () => {
	save({ favourites });
	const screen = await render(TrainingView, { sessions: SESSIONS });
	await screen.getByRole('button', { name: /^Train Name b/ }).click();
	await expect.element(screen.getByText('Level 0')).toBeVisible();

	const next = { ...createPlayerState(), collection: OWNED, favourites: [toCardId('a')] };
	const other = createPlayerStore(browserStorage);
	other.load();
	other.save(next);
	window.dispatchEvent(new StorageEvent('storage', { key: STATE_KEY }));

	await expect.element(screen.getByRole('button', { name: /^Train Name a/ })).toBeVisible();
	await expect
		.element(screen.getByRole('button', { name: /^Train Name b/ }))
		.not.toBeInTheDocument();
});

test('returns to the card when a session reports its points', async () => {
	save({ favourites });
	const screen = await render(TrainingView, { sessions: SESSIONS });
	await screen.getByRole('button', { name: /^Train Name b/ }).click();
	await screen.getByRole('button', { name: /Shooting/ }).click();
	await screen.getByRole('button', { name: 'Score 7' }).click();

	await expect.element(screen.getByText('Level 0')).toBeVisible();
	expect(createPlayerStore(browserStorage).load().state.training).toEqual({});
});
