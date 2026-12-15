import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { browserStorage, clearPlayerStorage } from '../../lib/state/player-store.ts';
import { resetSoundPlayer } from '../../lib/sound/player.ts';
import GuideView from './GuideView.svelte';

const player = { coins: 0, collection: {}, favourites: [], packs: 0 } as never;

test('links to the credits page and lists no sound credits', async () => {
	const screen = await render(GuideView, {
		player,
		cardSet: [] as never,
		faces: new Map(),
		onreset: () => true
	});

	await expect
		.element(screen.getByRole('link', { name: 'Credits and licences' }))
		.toHaveAttribute('href', '/credits');
	expect(screen.getByText(/From Wikimedia Commons/).elements()).toHaveLength(0);
});

const props = { player, cardSet: [] as never, faces: new Map(), onreset: () => true };

afterEach(() => {
	vi.unstubAllGlobals();
	resetSoundPlayer();
	clearPlayerStorage(browserStorage);
});

test('shows no Buzz switch where the browser cannot vibrate', async () => {
	vi.stubGlobal('navigator', { vibrate: undefined });
	const screen = await render(GuideView, props);

	expect(screen.getByRole('switch', { name: /Buzz/ }).elements()).toHaveLength(0);
});

test('the Buzz switch is on at first and its label follows a tap', async () => {
	vi.stubGlobal('navigator', { vibrate: () => true });
	const screen = await render(GuideView, props);
	const control = screen.getByRole('switch', { name: 'Buzz: on' });

	await expect.element(control).toHaveAttribute('aria-checked', 'true');
	await expect
		.element(screen.getByText('A short buzz when you open a pack, kick off or win.'))
		.toBeVisible();
	await control.click();

	await expect
		.element(screen.getByRole('switch', { name: 'Buzz: off' }))
		.toHaveAttribute('aria-checked', 'false');
});

test('Start again turns Buzz back on in the page', async () => {
	vi.stubGlobal('navigator', { vibrate: () => true });
	const screen = await render(GuideView, {
		...props,
		onreset: () => clearPlayerStorage(browserStorage).ok
	});
	await screen.getByRole('switch', { name: 'Buzz: on' }).click();
	await screen.getByRole('button', { name: 'Start again' }).click();
	await screen.getByRole('button', { name: 'Tap again to delete all cards' }).click();

	await expect.element(screen.getByRole('switch', { name: 'Buzz: on' })).toBeVisible();
});

test('turning Buzz on gives one short buzz', async () => {
	const vibrate = vi.fn(() => true);
	vi.stubGlobal('navigator', { vibrate });
	const screen = await render(GuideView, props);
	await screen.getByRole('switch', { name: 'Buzz: on' }).click();
	expect(vibrate).not.toHaveBeenCalled();
	await screen.getByRole('switch', { name: 'Buzz: off' }).click();

	expect(vibrate).toHaveBeenCalledOnce();
});
