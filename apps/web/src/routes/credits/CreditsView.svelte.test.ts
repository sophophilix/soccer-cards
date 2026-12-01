import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CreditsView from './CreditsView.svelte';
import type { PhotoCredit, VoiceCredit } from './credit-lists.ts';
import type { SoundCredit } from './sound-credits.ts';

const voices: VoiceCredit = {
	voices: 'Computer voices made with Kokoro',
	programs: [{ title: 'Kokoro v1.0', licenseCode: 'Apache-2.0', sourceUri: 'https://x.test/k' }]
};
const aSound = (o: Partial<SoundCredit> = {}): SoundCredit => ({
	role: 'crowd',
	author: 'Ann Example',
	licenseCode: 'CC0-1.0',
	sourceUri: 'https://commons.wikimedia.org/wiki/File:Crowd.wav',
	...o
});
const aPhoto = (o: Partial<PhotoCredit> = {}): PhotoCredit => ({
	playerName: 'Aaron Mooy',
	author: 'Granada',
	licenseCode: 'CC-BY-SA-4.0',
	sourceUri: 'https://commons.wikimedia.org/wiki/File:Mooy_850.jpg',
	...o
});
const show = (
	o: { voices?: VoiceCredit | undefined; sounds?: SoundCredit[]; photos?: PhotoCredit[] } = {}
) =>
	render(CreditsView, {
		voices: 'voices' in o ? o.voices : voices,
		sounds: o.sounds ?? [aSound()],
		photos: o.photos ?? [aPhoto()]
	});

test('shows the three sections in order under one title', async () => {
	const screen = await show();

	await expect
		.element(screen.getByRole('heading', { level: 1 }))
		.toHaveTextContent('Credits and licences');
	const names = screen
		.getByRole('heading', { level: 2 })
		.elements()
		.map((h) => h.textContent);
	expect(names).toEqual(['Voices', 'Music and sounds', 'Photos']);
});

test('shows the voices line, each program and its licence', async () => {
	const screen = await show();

	await expect.element(screen.getByText('Computer voices made with Kokoro')).toBeVisible();
	await expect.element(screen.getByText('Apache-2.0')).toBeVisible();
	await expect
		.element(screen.getByRole('link', { name: 'Kokoro v1.0' }))
		.toHaveAttribute('href', 'https://x.test/k');
});

test.each([
	['voices', { voices: undefined }, 'The game uses no voices.'],
	['sounds', { sounds: [] }, 'The game has no recorded sound.']
])('says so when there are no %s', async (_name, options, words) => {
	await expect.element((await show(options)).getByText(words)).toBeVisible();
});

test('shows a photo row as a list item with name, author, licence and file link', async () => {
	const screen = await show({ photos: [aPhoto(), aPhoto({ playerName: 'Bo Example', author: 'Other' })] });

	const list = screen.getByRole('list', { name: 'Photo credits' });
	expect(list.getByRole('listitem').elements()).toHaveLength(2);
	for (const text of ['Aaron Mooy', 'Granada', 'CC-BY-SA-4.0']) {
		await expect.element(screen.getByText(text)).toBeVisible();
	}
	await expect
		.element(screen.getByRole('link', { name: 'Mooy 850.jpg' }))
		.toHaveAttribute('href', aPhoto().sourceUri);
});

test('opens every outside link in the same tab with noopener noreferrer', async () => {
	await show();

	const links = [...document.querySelectorAll('a')];
	expect(links).toHaveLength(3);
	expect(links.map((a) => [a.getAttribute('rel'), a.getAttribute('target')])).toEqual(
		links.map(() => ['noopener noreferrer', null])
	);
});

test.each([
	['with', { sounds: [aSound({ changes: 'Cut' })], photos: [aPhoto({ changes: 'Cropped' })] }, 2],
	['without', {}, 0]
])('shows %s changes the matching Changes lines', async (_name, options, count) => {
	const screen = await show(options);

	expect(screen.getByText('Changes:').elements()).toHaveLength(count);
});

test('shows markup in an author as text', async () => {
	const screen = await show({ photos: [aPhoto({ author: '<b>Bold</b> <img src=x>' })] });

	await expect.element(screen.getByText('<b>Bold</b> <img src=x>')).toBeVisible();
	expect(document.querySelector('img[src="x"]')).toBeNull();
});
