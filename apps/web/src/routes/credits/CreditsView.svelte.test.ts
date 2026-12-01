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
interface Options {
	voices?: VoiceCredit | undefined;
	sounds?: SoundCredit[];
	photos?: PhotoCredit[];
}
const show = async (o: Options = {}): Promise<void> => {
	await render(CreditsView, {
		voices: 'voices' in o ? o.voices : voices,
		sounds: o.sounds ?? [aSound()],
		photos: o.photos ?? [aPhoto()]
	});
};
const text = (): string => document.body.textContent;

test('shows three sections in order, each credit with its details and a safe link', async () => {
	await show({ photos: [aPhoto(), aPhoto({ playerName: 'Bo Example' })] });

	const headings = [...document.querySelectorAll('h1, h2')].map((h) => h.textContent);
	expect(headings).toEqual(['Credits and licences', 'Voices', 'Music and sounds', 'Photos']);
	expect(document.querySelectorAll('ul[aria-label="Photo credits"] > li')).toHaveLength(2);
	for (const words of [
		'Computer voices made with Kokoro',
		'Apache-2.0',
		'Ann Example',
		'Granada'
	]) {
		expect(text()).toContain(words);
	}
	const links = [...document.querySelectorAll('a')];
	expect(links.map((a) => a.textContent)).toEqual([
		'Kokoro v1.0',
		'Crowd.wav',
		'Mooy 850.jpg',
		'Mooy 850.jpg'
	]);
	expect(links[2]?.getAttribute('href')).toBe(aPhoto().sourceUri);
	expect(links.map((a) => [a.rel, a.getAttribute('target')])).toEqual(
		links.map(() => ['noopener noreferrer', null])
	);
});

test.each([
	['no voices', { voices: undefined }, 'The game uses no voices.'],
	['no sounds', { sounds: [] }, 'The game has no recorded sound.']
])('says so with %s', async (_name, options, words) => {
	await show(options);

	expect(text()).toContain(words);
});

test.each([
	[
		'shows a Changes line for each credit that has changes',
		{ sounds: [aSound({ changes: 'Cut' })], photos: [aPhoto({ changes: 'Cropped' })] },
		2
	],
	['shows no Changes line when no credit has changes', {}, 0]
])('%s', async (_name, options, count) => {
	await show(options);

	expect(text().split('Changes:')).toHaveLength(count + 1);
});

test('shows markup in an author as text', async () => {
	await show({ photos: [aPhoto({ author: '<b>Bold</b> <img src=x>' })] });

	expect(text()).toContain('<b>Bold</b> <img src=x>');
	expect(document.querySelector('img[src="x"]')).toBeNull();
});
