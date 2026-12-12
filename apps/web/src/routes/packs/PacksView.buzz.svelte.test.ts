import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { resetSoundPlayer } from '../../lib/sound/player.ts';
import { SOUND_KEY } from '../../lib/sound/settings.svelte.ts';
import { BUZZ } from '../../lib/ui/haptics.ts';
import { browserStorage, clearPlayerStorage } from '../../lib/state/player-store.ts';
import PacksView from './PacksView.svelte';

// Seed 12 draws two Icons, so cards 9 and 10 of the pack are big.
vi.mock('../../lib/packs/pack-session.ts', async (original) => ({
	...(await original<typeof import('../../lib/packs/pack-session.ts')>()),
	randomSeed: () => 12
}));

const RATINGS = { pace: 80, shooting: 70, passing: 60, dribbling: 75, defending: 40, physical: 65 };
const TIERS = ['BASE', 'RARE', 'LEGEND', 'ICON'] as const;
const OPEN_FREE = { name: /^Open free pack/ };
const vibrate = vi.fn<(pattern: number[]) => boolean>(() => true);

beforeEach(() => {
	resetSoundPlayer();
	clearPlayerStorage(browserStorage);
	browserStorage()?.removeItem(SOUND_KEY);
	Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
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
});
afterEach(() => {
	vi.unstubAllGlobals();
	vibrate.mockClear();
	Reflect.deleteProperty(navigator, 'vibrate');
});

async function openPack(screen: Awaited<ReturnType<typeof render>>): Promise<void> {
	await expect.element(screen.getByRole('button', OPEN_FREE)).toBeEnabled();
	await screen.getByRole('button', OPEN_FREE).click();
	await expect.element(screen.getByText('Card 1 of 10'), { timeout: 5000 }).toBeVisible();
}

test('a pack buzzes the tear, then an Icon buzzes once more', async () => {
	const screen = await render(PacksView);
	await openPack(screen);

	for (let card = 1; card < 9; card += 1) {
		await screen.getByRole('button', { name: 'Next card' }).click();
	}

	await expect.element(screen.getByText('Card 9 of 10')).toBeVisible();
	expect(vibrate.mock.calls).toEqual([[[...BUZZ.tear]], [[...BUZZ.bigCard]]]);
});

test('skipping to all cards fires no card buzz', async () => {
	const screen = await render(PacksView);
	await openPack(screen);

	await screen.getByRole('button', { name: 'Skip to all cards' }).click();

	await expect.element(screen.getByRole('heading', { name: 'Your 10 cards' })).toBeVisible();
	expect(vibrate.mock.calls).toEqual([[[...BUZZ.tear]]]);
});

test('with Sounds off a pack opens without a buzz', async () => {
	browserStorage()?.setItem(SOUND_KEY, JSON.stringify({ music: true, sounds: false }));
	const screen = await render(PacksView);

	await openPack(screen);

	expect(vibrate).not.toHaveBeenCalled();
});
