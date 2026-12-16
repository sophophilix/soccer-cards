import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createPlayerState } from '@soccer-cards/game';
import { STATE_KEY, browserStorage, clearPlayerStorage } from '../../lib/state/player-store.ts';
import PacksView from './PacksView.svelte';

// Seed 2 draws a Rare as card 9 and a Legend as card 10.
vi.mock('../../lib/packs/pack-session.ts', async (original) => ({
	...(await original<typeof import('../../lib/packs/pack-session.ts')>()),
	randomSeed: () => 2
}));

const RATINGS = { pace: 80, shooting: 70, passing: 60, dribbling: 75, defending: 40, physical: 65 };
const TIERS = ['BASE', 'RARE', 'LEGEND', 'ICON'] as const;
const OPEN_FREE = { name: /^Open free pack/ };

function serveCards(): void {
	const players = Array.from({ length: 8 }, (_, index) => ({
		name: `players/test-player-${String(index)}`,
		displayName: `Test Player ${String(index)}`,
		state: 'ACTIVE',
		club: 'clubs/test-club',
		nationalTeamCode: 'ENG',
		position: 'FORWARD',
		tier: TIERS[Math.min(index, 3)],
		cardNumber: index + 1,
		outfieldRatings: RATINGS,
		playStats: { attack: 70, defence: 40, control: 60, overall: 60 }
	}));
	const clubs = [{ name: 'clubs/test-club', displayName: 'Test Club' }];
	vi.stubGlobal('fetch', (path: string) =>
		Promise.resolve(
			new Response(JSON.stringify(path.endsWith('/players.json') ? { players } : { clubs }))
		)
	);
}

beforeEach(() => {
	clearPlayerStorage(browserStorage);
	serveCards();
});
afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

test('a double tap on Open opens one pack', async () => {
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();

	const open = screen.getByRole('button', OPEN_FREE).element() as HTMLElement;
	open.click();
	open.click();

	await expect.element(screen.getByText('Card 1 of 10')).toBeVisible();
	const saved = JSON.parse(browserStorage()?.getItem(STATE_KEY) ?? '{}') as { freePacks?: number };
	expect(saved.freePacks).toBe(1);
});

test('a second tap during the tear does not open another pack', async () => {
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();

	const cover = screen
		.getByRole('button', { name: /^Pack of 10 cards/ })
		.element() as HTMLButtonElement;
	cover.click();
	await expect.element(screen.getByRole('button', { name: /^Pack of 10 cards/ })).toBeDisabled();
	cover.click();
	(screen.getByRole('button', { name: /^Open free pack/ }).element() as HTMLElement).click();

	await expect.element(screen.getByText('Card 1 of 10')).toBeVisible();
	const saved = JSON.parse(browserStorage()?.getItem(STATE_KEY) ?? '{}') as { freePacks?: number };
	expect(saved.freePacks).toBe(1);
});

test('says so when the device cannot save progress, and still opens the pack', async () => {
	vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
		throw new Error('blocked');
	});
	const screen = await render(PacksView);

	await expect
		.element(screen.getByText(/^Your cards can't be saved on this device\./))
		.toBeVisible();
	await screen.getByRole('button', OPEN_FREE).click();

	await expect.element(screen.getByText('Card 1 of 10')).toBeVisible();
});

test('says so when the device is full, and still shows the pack', async () => {
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
		throw new DOMException('full', 'QuotaExceededError');
	});

	await screen.getByRole('button', OPEN_FREE).click();

	await expect
		.element(screen.getByText('This device is full, so your cards were not saved.'))
		.toBeVisible();
	await expect.element(screen.getByText('Card 1 of 10')).toBeVisible();
});

test('a tap on the card moves on one card, and the stack waits under it', async () => {
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	await screen.getByRole('button', OPEN_FREE).click();
	await expect.element(screen.getByText('Card 1 of 10')).toBeVisible();
	expect(document.querySelectorAll('.deckcard')).toHaveLength(4);

	document.querySelector<HTMLElement>('.cardtap')?.click();

	await expect.element(screen.getByText('Card 2 of 10')).toBeVisible();
});

test('the stack of a jumbo pack shows four cards at most', async () => {
	browserStorage()?.setItem(STATE_KEY, JSON.stringify({ ...createPlayerState(), coins: 20 }));
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', { name: /^Open jumbo/ })).toBeEnabled();

	await screen.getByRole('button', { name: /^Open jumbo/ }).click();

	await expect.element(screen.getByText('Card 1 of 50')).toBeVisible();
	expect(document.querySelectorAll('.deckcard')).toHaveLength(4);
});

async function openAndTapToTheLuckyCard(screen: Awaited<ReturnType<typeof render>>): Promise<void> {
	await screen.getByRole('button', OPEN_FREE).click();
	await expect.element(screen.getByText('Card 1 of 10')).toBeVisible();
	for (let tap = 0; tap < 8; tap++) {
		await screen.getByRole('button', { name: 'Next card' }).click();
	}
}

test('a lucky card shows its chip before its face, then flips by itself', async () => {
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();

	await openAndTapToTheLuckyCard(screen);

	await expect.element(screen.getByText('A lucky card!')).toBeVisible();
	expect(screen.getByText('Card 9 of 10').elements()).toHaveLength(0);
	await expect.element(screen.getByText('Card 9 of 10')).toBeVisible();
	expect(screen.getByText('A lucky card!').elements()).toHaveLength(0);
});

test('with reduced motion a lucky card shows its chip and its face at once, with no burst', async () => {
	vi.spyOn(window, 'matchMedia').mockImplementation(
		(query) => ({ matches: true, media: query }) as MediaQueryList
	);
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();

	await openAndTapToTheLuckyCard(screen);

	await expect.element(screen.getByText('Card 9 of 10')).toBeVisible();
	await expect.element(screen.getByText('A lucky card!')).toBeVisible();
	expect(document.querySelectorAll('.glowbox')).toHaveLength(0);
});

test('a tap during the announcement flips the lucky card', async () => {
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	await openAndTapToTheLuckyCard(screen);
	await expect.element(screen.getByText('A lucky card!')).toBeVisible();

	await screen.getByRole('button', { name: 'Flip it' }).click();

	await expect.element(screen.getByText('Card 9 of 10')).toBeVisible();
});

test('Skip during an announcement shows the summary', async () => {
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	await openAndTapToTheLuckyCard(screen);
	await expect.element(screen.getByText('A lucky card!')).toBeVisible();

	await screen.getByRole('button', { name: 'Skip to all cards' }).click();

	await expect.element(screen.getByRole('heading', { name: 'Your 10 cards' })).toBeVisible();
});

const stackTransform = (): string =>
	document.querySelector<HTMLElement>('.deck')?.style.transform ?? '';

test('a Legend announcement shakes the last card stack, and a tap leaves it at rest', async () => {
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	await openAndTapToTheLuckyCard(screen);
	await screen.getByRole('button', { name: 'Flip it' }).click();
	await expect.element(screen.getByText('Card 9 of 10')).toBeVisible();
	await screen.getByRole('button', { name: 'Next card' }).click();
	await expect.element(screen.getByText('A lucky card!')).toBeVisible();

	await expect.poll(stackTransform).not.toBe('');
	await screen.getByRole('button', { name: 'Flip it' }).click();

	await expect.element(screen.getByText('Card 10 of 10')).toBeVisible();
	expect(stackTransform()).toBe('');
});

test('a Rare announcement does not shake the stack', async () => {
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	await openAndTapToTheLuckyCard(screen);
	await expect.element(screen.getByText('A lucky card!')).toBeVisible();
	expect(document.querySelector('.glowbox.rare')).not.toBeNull();

	await new Promise((done) => setTimeout(done, 300));

	expect(stackTransform()).toBe('');
});
