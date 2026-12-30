import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createPlayerState } from '@soccer-cards/game';
import { STATE_KEY, browserStorage, clearPlayerStorage } from '../../lib/state/player-store.ts';
import PacksView from './PacksView.svelte';

// Seed 2 draws a Rare as card 9. Seed 90 draws a Legend as card 9, with one more card after it.
let seed = 2;
vi.mock('../../lib/packs/pack-session.ts', async (original) => ({
	...(await original<typeof import('../../lib/packs/pack-session.ts')>()),
	randomSeed: () => seed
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
	seed = 2;
	clearPlayerStorage(browserStorage);
	serveCards();
});
afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

test('the view is named Shop', async () => {
	const screen = await render(PacksView);

	await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Shop');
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

// The hidden status region says the same words, so find the visible chip by its test id.
function luckyChip(
	screen: Awaited<ReturnType<typeof render>>
): ReturnType<typeof screen.getByText> {
	return screen.getByTestId('lucky-chip');
}

// The pack view has its own status region, so pick the reveal's by its element.
function luckyStatus(): string | undefined {
	return document.querySelector('div[role="status"]')?.textContent;
}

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

	await expect.element(luckyChip(screen)).toBeVisible();
	expect(screen.getByText('Card 9 of 10').elements()).toHaveLength(0);
	await expect.element(screen.getByText('Card 9 of 10')).toBeVisible();
	expect(screen.getByTestId('lucky-chip').elements()).toHaveLength(0);
});

test('with reduced motion a lucky card shows its chip and its face at once, with no burst', async () => {
	vi.spyOn(window, 'matchMedia').mockImplementation(
		(query) => ({ matches: true, media: query }) as MediaQueryList
	);
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();

	await openAndTapToTheLuckyCard(screen);

	await expect.element(screen.getByText('Card 9 of 10')).toBeVisible();
	await expect.element(luckyChip(screen)).toBeVisible();
	expect(document.querySelectorAll('.glowbox')).toHaveLength(0);
});

test('a tap during the announcement flips the lucky card', async () => {
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	await openAndTapToTheLuckyCard(screen);
	await expect.element(luckyChip(screen)).toBeVisible();

	await screen.getByRole('button', { name: 'Flip it' }).click();

	await expect.element(screen.getByText('Card 9 of 10')).toBeVisible();
});

test('Skip during an announcement shows the summary', async () => {
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	await openAndTapToTheLuckyCard(screen);
	await expect.element(luckyChip(screen)).toBeVisible();

	await screen.getByRole('button', { name: 'Skip to all cards' }).click();

	await expect.element(screen.getByRole('heading', { name: 'Your 10 cards' })).toBeVisible();
});

function theStack(): HTMLElement {
	const deck = document.querySelector<HTMLElement>('.deck');
	if (!deck) throw new Error('the stack is missing');
	return deck;
}

test('a Legend announcement shakes the stack, and a tap leaves it at rest', async () => {
	seed = 90;
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	await openAndTapToTheLuckyCard(screen);
	await expect.element(luckyChip(screen)).toBeVisible();
	expect(document.querySelector('.glowbox.legend')).not.toBeNull();

	await expect.poll(() => theStack().style.transform).not.toBe('');
	await screen.getByRole('button', { name: 'Flip it' }).click();

	await expect.element(screen.getByText('Card 9 of 10')).toBeVisible();
	expect(theStack().style.transform).toBe('');
});

test('a Rare announcement does not shake the stack', async () => {
	seed = 2;
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	await openAndTapToTheLuckyCard(screen);
	await expect.element(luckyChip(screen)).toBeVisible();

	expect(document.querySelector('.glowbox.rare')).not.toBeNull();
	expect(theStack().style.transform).toBe('');
});

test('the status region reads a lucky card during the announcement and is empty after the flip', async () => {
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();

	await openAndTapToTheLuckyCard(screen);
	await expect.poll(luckyStatus).toBe('A lucky card!');
	await expect.element(screen.getByText('Card 9 of 10')).toBeVisible();

	await expect.poll(luckyStatus).toBe('');
});

test('the status region is empty after Skip during an announcement', async () => {
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	await openAndTapToTheLuckyCard(screen);
	await expect.poll(luckyStatus).toBe('A lucky card!');

	await screen.getByRole('button', { name: 'Skip to all cards' }).click();

	await expect.element(screen.getByRole('heading', { name: 'Your 10 cards' })).toBeVisible();
	await expect.poll(luckyStatus).toBe('');
});

test('with reduced motion the status region reads a lucky card when it shows', async () => {
	vi.spyOn(window, 'matchMedia').mockImplementation(
		(query) => ({ matches: true, media: query }) as MediaQueryList
	);
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();

	await openAndTapToTheLuckyCard(screen);

	await expect.element(screen.getByText('Card 9 of 10')).toBeVisible();
	await expect.poll(luckyStatus).toBe('A lucky card!');
});

test('a Legend shake that runs out leaves the stack with no transform', async () => {
	seed = 90;
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	await openAndTapToTheLuckyCard(screen);
	await expect.poll(() => theStack().style.transform).not.toBe('');

	await expect.element(screen.getByText('Card 9 of 10')).toBeVisible();

	expect(theStack().style.transform).toBe('');
});

test('Skip during the Legend shake leaves no transform on the stack', async () => {
	seed = 90;
	const screen = await render(PacksView);
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	await openAndTapToTheLuckyCard(screen);
	await expect.poll(() => theStack().style.transform).not.toBe('');
	const stack = theStack();

	await screen.getByRole('button', { name: 'Skip to all cards' }).click();

	await expect.element(screen.getByRole('heading', { name: 'Your 10 cards' })).toBeVisible();
	expect(stack.style.transform).toBe('');
});

test('a reload on the summary shows the grid at once, with no deal', async () => {
	const first = await render(PacksView);
	await expect.element(first.getByRole('button', OPEN_FREE)).toBeEnabled();
	await first.getByRole('button', OPEN_FREE).click();
	await first.getByRole('button', { name: 'Skip to all cards' }).click();
	await expect.element(first.getByRole('heading', { name: 'Your 10 cards' })).toBeVisible();
	await expect.poll(() => document.querySelectorAll('[data-popping]').length).toBe(0);
	await first.unmount();

	const reloaded = await render(PacksView);

	await expect.element(reloaded.getByRole('heading', { name: 'Your 10 cards' })).toBeVisible();
	expect(document.querySelectorAll('[data-popping]')).toHaveLength(0);
});
