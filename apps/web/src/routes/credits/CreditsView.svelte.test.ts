import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CreditsView from './CreditsView.svelte';
import type { PhotoCredit, VoiceCredit } from './credit-lists.ts';
import type { SoundCredit } from './sound-credits.ts';

const voices: VoiceCredit = {
	voices: 'Computer voices made with Kokoro',
	programs: [
		{ title: 'Kokoro v1.0', licenseCode: 'Apache-2.0', sourceUri: 'https://example.test/kokoro' }
	]
};

const aSound = (overrides: Partial<SoundCredit> = {}): SoundCredit => ({
	role: 'crowd',
	author: 'Ann Example',
	licenseCode: 'CC0-1.0',
	sourceUri: 'https://commons.wikimedia.org/wiki/File:Crowd.wav',
	...overrides
});

const aPhoto = (overrides: Partial<PhotoCredit> = {}): PhotoCredit => ({
	playerName: 'Aaron Mooy',
	author: 'Granada',
	licenseCode: 'CC-BY-SA-4.0',
	sourceUri: 'https://commons.wikimedia.org/wiki/File:Mooy_850.jpg',
	...overrides
});

interface Options {
	readonly voices?: VoiceCredit | undefined;
	readonly sounds?: readonly SoundCredit[];
	readonly photos?: readonly PhotoCredit[];
}

function renderCredits(options: Options = {}): ReturnType<typeof render> {
	return render(CreditsView, {
		voices: 'voices' in options ? options.voices : voices,
		sounds: options.sounds ?? [aSound()],
		photos: options.photos ?? [aPhoto()]
	});
}

test('shows the three sections in order under one title', async () => {
	const screen = await renderCredits();

	await expect
		.element(screen.getByRole('heading', { level: 1, name: 'Credits and licences' }))
		.toBeVisible();
	const names = screen
		.getByRole('heading', { level: 2 })
		.elements()
		.map((heading) => heading.textContent);
	expect(names).toEqual(['Voices', 'Music and sounds', 'Photos']);
});

test('names each voice program with its licence and a source link', async () => {
	const screen = await renderCredits();

	await expect.element(screen.getByText('Computer voices made with Kokoro')).toBeVisible();
	await expect.element(screen.getByText('Apache-2.0')).toBeVisible();
	await expect
		.element(screen.getByRole('link', { name: 'Kokoro v1.0' }))
		.toHaveAttribute('href', 'https://example.test/kokoro');
});

test('says no voices are used when none are credited', async () => {
	const screen = await renderCredits({ voices: undefined });

	await expect.element(screen.getByText('The game uses no voices.')).toBeVisible();
});

test('shows a photo row with the name, author, licence and Commons file link', async () => {
	const screen = await renderCredits();

	await expect.element(screen.getByText('Aaron Mooy')).toBeVisible();
	await expect.element(screen.getByText('Granada')).toBeVisible();
	await expect.element(screen.getByText('CC-BY-SA-4.0')).toBeVisible();
	await expect
		.element(screen.getByRole('link', { name: 'Mooy 850.jpg' }))
		.toHaveAttribute('href', 'https://commons.wikimedia.org/wiki/File:Mooy_850.jpg');
});

test('lists photos as a list, one item each', async () => {
	const screen = await renderCredits({
		photos: [aPhoto(), aPhoto({ playerName: 'Bo Example' })]
	});

	const list = screen.getByRole('list', { name: 'Photo credits' });
	await expect.element(list).toBeVisible();
	expect(list.getByRole('listitem').elements()).toHaveLength(2);
});

test('opens every outside link in the same tab with noopener noreferrer', async () => {
	await renderCredits();

	const links = [...document.querySelectorAll('a')];
	expect(links.length).toBeGreaterThanOrEqual(3);
	for (const link of links) {
		expect(link.getAttribute('rel')).toBe('noopener noreferrer');
		expect(link.getAttribute('target')).toBeNull();
	}
});

test('shows a Changes line only when the credit has changes', async () => {
	const screen = await renderCredits({
		sounds: [aSound({ changes: 'Cut to a loop' }), aSound({ role: 'kick' })],
		photos: [aPhoto({ changes: 'Cropped' }), aPhoto({ playerName: 'Bo Example' })]
	});

	expect(screen.getByText('Changes:').elements()).toHaveLength(2);
	await expect.element(screen.getByText('Cut to a loop')).toBeVisible();
	await expect.element(screen.getByText('Cropped')).toBeVisible();
});

test('shows no Changes line when no credit has changes', async () => {
	const screen = await renderCredits();

	expect(screen.getByText('Changes:').elements()).toHaveLength(0);
});

test('shows markup in an author as text', async () => {
	const screen = await renderCredits({ photos: [aPhoto({ author: '<b>Bold</b> <img src=x>' })] });

	await expect.element(screen.getByText('<b>Bold</b> <img src=x>')).toBeVisible();
	expect(document.querySelector('img[src="x"]')).toBeNull();
});

test('says there is no recorded sound when the sound list is empty', async () => {
	const screen = await renderCredits({ sounds: [] });

	await expect.element(screen.getByText('The game has no recorded sound.')).toBeVisible();
});
