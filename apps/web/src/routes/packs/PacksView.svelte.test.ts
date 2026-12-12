import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { resetSoundPlayer } from '../../lib/sound/player.ts';
import { SOUND_KEY } from '../../lib/sound/settings.svelte.ts';
import { BUZZ } from '../../lib/ui/haptics.ts';
import { STATE_KEY, browserStorage, clearPlayerStorage } from '../../lib/state/player-store.ts';
import PacksView from './PacksView.svelte';

// Seed 1 draws two Rare lucky cards. Seed 12 draws two Icons, so cards 9 and 10 are big.
const seed = vi.hoisted(() => ({ value: 1 }));
vi.mock('../../lib/packs/pack-session.ts', async (original) => ({
	...(await original<typeof import('../../lib/packs/pack-session.ts')>()),
	randomSeed: () => seed.value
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
	seed.value = 1;
	resetSoundPlayer();
	clearPlayerStorage(browserStorage);
	browserStorage()?.removeItem(SOUND_KEY);
	serveCards();
});
afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	Reflect.deleteProperty(navigator, 'vibrate');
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

function aVibrate(): ReturnType<typeof vi.fn> {
	const vibrate = vi.fn(() => true);
	Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
	return vibrate;
}

async function openPack(screen: Awaited<ReturnType<typeof render>>): Promise<void> {
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	await screen.getByRole('button', OPEN_FREE).click();
	await expect.element(screen.getByText('Card 1 of 10'), { timeout: 5000 }).toBeVisible();
}

async function nextCards(screen: Awaited<ReturnType<typeof render>>, count: number): Promise<void> {
	for (let done = 0; done < count; done += 1) {
		await screen.getByRole('button', { name: 'Next card' }).click();
	}
}

test('opening a pack buzzes the tear, and a Rare card adds no buzz', async () => {
	const vibrate = aVibrate();
	const screen = await render(PacksView);

	await openPack(screen);
	await nextCards(screen, 9);

	await expect.element(screen.getByText('Card 10 of 10')).toBeVisible();
	expect(vibrate.mock.calls).toEqual([[[...BUZZ.tear]]]);
});

test('revealing an Icon buzzes once more', async () => {
	seed.value = 12;
	const vibrate = aVibrate();
	const screen = await render(PacksView);

	await openPack(screen);
	await nextCards(screen, 8);

	await expect.element(screen.getByText('Card 9 of 10')).toBeVisible();
	expect(vibrate.mock.calls).toEqual([[[...BUZZ.tear]], [[...BUZZ.bigCard]]]);
});

test('skipping to all cards fires no card buzz', async () => {
	seed.value = 12;
	const vibrate = aVibrate();
	const screen = await render(PacksView);

	await openPack(screen);
	await screen.getByRole('button', { name: 'Skip to all cards' }).click();

	await expect.element(screen.getByRole('heading', { name: 'Your 10 cards' })).toBeVisible();
	expect(vibrate.mock.calls).toEqual([[[...BUZZ.tear]]]);
});

test('with Sounds off a pack opens without a buzz', async () => {
	browserStorage()?.setItem(SOUND_KEY, JSON.stringify({ music: true, sounds: false }));
	const vibrate = aVibrate();
	const screen = await render(PacksView);

	await openPack(screen);

	expect(vibrate).not.toHaveBeenCalled();
});
