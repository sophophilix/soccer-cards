import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import GuideView from './GuideView.svelte';
import type { SoundCredit } from './sound-credits.ts';

const noop = (): boolean => true;
const player = { coins: 0, collection: {}, favourites: [], packs: 0 } as never;

function aSound(overrides: Partial<SoundCredit> = {}): SoundCredit {
	return {
		role: 'crowd',
		author: 'Ann Example',
		licenseCode: 'CC0-1.0',
		sourceUri: 'https://commons.wikimedia.org/wiki/File:Crowd.wav',
		...overrides
	};
}

function renderGuide(sounds: readonly SoundCredit[]): ReturnType<typeof render> {
	return render(GuideView, {
		player,
		cardSet: [] as never,
		faces: new Map(),
		sounds,
		onreset: noop
	});
}

test('lists each sound once with its author, licence and Commons link', async () => {
	const screen = await renderGuide([
		aSound(),
		aSound({ role: 'music-match', author: 'Bo Example', licenseCode: 'CC-BY-3.0-US' })
	]);

	await expect.element(screen.getByRole('heading', { name: 'Music and sounds' })).toBeVisible();
	expect(screen.getByRole('listitem').elements()).toHaveLength(2);
	await expect.element(screen.getByText('Ann Example')).toBeVisible();
	await expect.element(screen.getByText('CC-BY-3.0-US')).toBeVisible();
	await expect
		.element(screen.getByRole('link', { name: /Crowd/ }))
		.toHaveAttribute('href', 'https://commons.wikimedia.org/wiki/File:Crowd.wav');
});

test('shows the changes only when the sound has some', async () => {
	const screen = await renderGuide([
		aSound({ changes: 'Cut to an 18-second loop' }),
		aSound({ role: 'kick', author: 'Cy Example' })
	]);

	await expect.element(screen.getByText('Cut to an 18-second loop')).toBeVisible();
	expect(screen.getByText('Changes:').elements()).toHaveLength(1);
});

test('shows markup in an author as text', async () => {
	const screen = await renderGuide([aSound({ author: '<b>Bold</b> <img src=x>' })]);

	await expect.element(screen.getByText('<b>Bold</b> <img src=x>')).toBeVisible();
	expect(document.querySelector('img[src="x"]')).toBeNull();
});

test('says there is no recorded sound when the list is empty', async () => {
	const screen = await renderGuide([]);

	await expect.element(screen.getByText('The game has no recorded sound.')).toBeVisible();
});
