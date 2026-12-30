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
	await expect.element(screen.getByText('+2')).toBeVisible();
	await expect.element(screen.getByText('Shooting 70, plus 2 from training')).toBeInTheDocument();
	await expect
		.element(screen.getByRole('progressbar', { name: 'Training bar' }))
		.toHaveAttribute('aria-valuenow', '40');
	const session = screen.getByRole('button', { name: /Shooting/ });
	await expect.element(session.getByText('Shooting', { exact: true })).toBeVisible();
	await expect.element(session.getByText('Take five shots.')).toBeVisible();
});

test('shows no plus when a rating has no bonus', async () => {
	save({ favourites });
	const screen = await render(TrainingView, { sessions: SESSIONS });
	await screen.getByRole('button', { name: /^Train Name a/ }).click();

	await expect.element(screen.getByText('Shooting 70')).toBeVisible();
	await expect.element(screen.getByText('+', { exact: false })).not.toBeInTheDocument();
});

test('a session that reports its points twice trains the card once', async () => {
	save({ favourites });
	const screen = await render(TrainingView, { sessions: SESSIONS });
	await screen.getByRole('button', { name: /^Train Name b/ }).click();
	await screen.getByRole('button', { name: /Shooting/ }).click();
	await screen.getByRole('button', { name: 'Score 7 twice' }).click();

	await expect.element(screen.getByRole('heading', { name: '7 points!' })).toBeVisible();
	const saved = createPlayerStore(browserStorage).load().state;
	expect(saved.training[toCardId('b')]?.points).toBe(7);
});

test('clears the result announcement when the round is left', async () => {
	save({ favourites });
	const screen = await render(TrainingView, { sessions: SESSIONS });
	await screen.getByRole('button', { name: /^Train Name b/ }).click();
	await screen.getByRole('button', { name: /Shooting/ }).click();
	await screen.getByRole('button', { name: 'Score 1' }).click();
	await expect.element(screen.getByRole('status')).not.toBeEmptyDOMElement();
	await screen.getByRole('button', { name: 'Back to b' }).click();

	await expect.element(screen.getByRole('status')).toHaveTextContent('');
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

test('a session that reports 7 points shows the bar and the coins, and saves them', async () => {
	save({ favourites, trainingPointsTowardsCoin: 10 });
	const screen = await render(TrainingView, { sessions: SESSIONS });
	await screen.getByRole('button', { name: /^Train Name b/ }).click();
	await screen.getByRole('button', { name: /Shooting/ }).click();
	await screen.getByRole('button', { name: 'Score 7' }).click();

	await expect.element(screen.getByRole('heading', { name: '7 points!' })).toHaveFocus();
	await expect.element(screen.getByText('The bar is at 70%.').first()).toBeVisible();
	await expect.element(screen.getByText('You earned 1 coin.')).toBeVisible();
	const saved = createPlayerStore(browserStorage).load().state;
	expect(saved.coins).toBe(1);
	expect(saved.training[toCardId('b')]?.points).toBe(7);
});

test('says 1 point, not 1 points, and goes back to the card', async () => {
	save({ favourites });
	const screen = await render(TrainingView, { sessions: SESSIONS });
	await screen.getByRole('button', { name: /^Train Name b/ }).click();
	await screen.getByRole('button', { name: /Shooting/ }).click();
	await screen.getByRole('button', { name: 'Score 1' }).click();

	await expect.element(screen.getByRole('heading', { name: '1 point!' })).toBeVisible();
	await expect.element(screen.getByText('Keep going. Every 15 points earns a coin.')).toBeVisible();
	await screen.getByRole('button', { name: 'Another go' }).click();
	await expect.element(screen.getByRole('button', { name: 'Score 7' })).toBeVisible();
	await screen.getByRole('button', { name: 'Score 1' }).click();
	await screen.getByRole('button', { name: 'Back to b' }).click();
	await expect.element(screen.getByText('Level 1')).not.toBeInTheDocument();
	await expect.element(screen.getByText('Level 0')).toBeVisible();
});

test('a level-up result names the new bonus', async () => {
	save({
		favourites,
		training: { [toCardId('b')]: { points: 5, level: 0, bonus: {} } }
	});
	const screen = await render(TrainingView, { sessions: SESSIONS });
	await screen.getByRole('button', { name: /^Train Name b/ }).click();
	await screen.getByRole('button', { name: /Shooting/ }).click();
	await screen.getByRole('button', { name: 'Score 7' }).click();

	await expect
		.element(screen.getByText('Name b went up a level! Now Shooting +1.').first())
		.toBeVisible();
});

test('points outside 0 to 10 save nothing and return to the card', async () => {
	save({ favourites });
	const screen = await render(TrainingView, { sessions: SESSIONS });
	await screen.getByRole('button', { name: /^Train Name b/ }).click();
	await screen.getByRole('button', { name: /Shooting/ }).click();
	await screen.getByRole('button', { name: 'Score 11' }).click();

	await expect.element(screen.getByText('Level 0')).toBeVisible();
	const saved = createPlayerStore(browserStorage).load().state;
	expect(saved.training).toEqual({});
});

test('moves focus to the heading of the list, the card and the result', async () => {
	save({ favourites });
	const screen = await render(TrainingView, { sessions: SESSIONS });
	await expect.element(screen.getByRole('heading', { level: 2, name: 'Training' })).toHaveFocus();
	await screen.getByRole('button', { name: /^Train Name b/ }).click();
	await expect.element(screen.getByRole('heading', { level: 2, name: 'Name b' })).toHaveFocus();
	await screen.getByRole('button', { name: /Shooting/ }).click();
	await screen.getByRole('button', { name: 'Score 7' }).click();
	await expect.element(screen.getByRole('heading', { name: '7 points!' })).toHaveFocus();
});

test('a refused save shows the notice, not the result, and keeps the old state', async () => {
	save({ favourites });
	const screen = await render(TrainingView, { sessions: SESSIONS });
	await screen.getByRole('button', { name: /^Train Name b/ }).click();
	await screen.getByRole('button', { name: /Shooting/ }).click();
	const other = createPlayerStore(browserStorage);
	const { state } = other.load();
	other.save({ ...state, coins: 3 });
	await screen.getByRole('button', { name: 'Score 7' }).click();

	await expect
		.element(
			screen.getByText('The game is open in another tab, so your cards were not saved here.')
		)
		.toBeVisible();
	await expect.element(screen.getByText('Level 0')).toBeVisible();
	await expect.element(screen.getByRole('heading', { name: '7 points!' })).not.toBeInTheDocument();
	expect(createPlayerStore(browserStorage).load().state.training).toEqual({});
});

test('the list has a Back to Play link to the Play menu', async () => {
	save({ favourites });
	const screen = await render(TrainingView, { sessions: SESSIONS });

	await expect
		.element(screen.getByRole('link', { name: 'Back to Play' }))
		.toHaveAttribute('href', '/games');
});
