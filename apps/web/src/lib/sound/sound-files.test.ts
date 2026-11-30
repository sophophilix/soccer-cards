import { expect, test } from 'vitest';
import { createSoundSettings } from './settings.svelte.ts';
import { createSound } from './sound.svelte.ts';
import type { BufferSourceLike, ContextLike, OscillatorLike } from './sound.svelte.ts';

const ROLES = ['crowd', 'goal-roar', 'kick', 'music-match', 'whistle'] as const;
const LIST = { sounds: ROLES.map((role) => ({ role, uri: `sounds/${role}.mp3` })) };
const LIST_PATH = '/api/v1/sounds.json';
const pathOf = (role: string): string => `/api/v1/sounds/${role}.mp3`;
/** Each fake file is as many bytes as its place in ROLES plus one, so a test can tell them apart. */
const bytesOf = (role: (typeof ROLES)[number]): number => ROLES.indexOf(role) + 1;
const none = () => undefined;

class FakeSource implements BufferSourceLike {
	buffer: { length: number } | null = null;
	loop = false;
	onended = null;
	started = false;
	stopped = false;
	connect = none;
	disconnect = none;
	start = () => {
		this.started = true;
	};
	stop = (when: number) => {
		this.stopped ||= when <= 0;
	};
}

class FakeContext implements ContextLike {
	currentTime = 0;
	destination = {};
	state = 'running';
	levels: number[] = [];
	tones = 0;
	sources: FakeSource[] = [];
	badDecode = new Set<number>();
	resume = () => Promise.resolve();
	createOscillator(): OscillatorLike {
		this.tones += 1;
		return {
			type: 'sine',
			frequency: { setValueAtTime: none },
			onended: null,
			connect: none,
			disconnect: none,
			start: none,
			stop: none
		};
	}
	createGain() {
		const setValueAtTime = (value: number) => this.levels.push(value);
		return {
			gain: { setValueAtTime, linearRampToValueAtTime: none },
			connect: none,
			disconnect: none
		};
	}
	createBufferSource(): FakeSource {
		this.sources.push(new FakeSource());
		return this.sources[this.sources.length - 1] ?? new FakeSource();
	}
	decodeAudioData(data: ArrayBuffer): Promise<{ length: number }> {
		return this.badDecode.has(data.byteLength)
			? Promise.reject(new Error('bad audio'))
			: Promise.resolve({ length: data.byteLength });
	}
	get playing(): FakeSource[] {
		return this.sources.filter((s) => s.started && !s.stopped);
	}
}

interface Options {
	readonly list?: { ok?: boolean; json?: () => Promise<unknown> } | 'fail';
	readonly badFile?: string;
	readonly noAudio?: boolean;
}

function setup(options: Options = {}) {
	const context = new FakeContext();
	const input = new EventTarget();
	const page = { hidden: false, events: new EventTarget() };
	const fetched: string[] = [];
	const sound = createSound({
		settings: createSoundSettings(none),
		createContext: () => (options.noAudio === true ? undefined : context),
		fetchFile: (path) => {
			fetched.push(path);
			const role = ROLES.find((r) => path === pathOf(r));
			const reply = {
				ok: true,
				json: () => Promise.resolve(LIST),
				arrayBuffer: () => Promise.resolve(new ArrayBuffer(role === undefined ? 0 : bytesOf(role)))
			};
			if (path === LIST_PATH) {
				return options.list === 'fail'
					? Promise.reject(new Error('offline'))
					: Promise.resolve({ ...reply, ...options.list });
			}
			return role === undefined || path === options.badFile
				? Promise.reject(new Error('404'))
				: Promise.resolve(reply);
		},
		input,
		page: { isHidden: () => page.hidden, events: page.events }
	});
	sound.listen();
	return {
		context,
		sound,
		fetched,
		tap: () => input.dispatchEvent(new Event('pointerdown')),
		setHidden(hidden: boolean) {
			page.hidden = hidden;
			page.events.dispatchEvent(new Event('visibilitychange'));
		}
	};
}

async function loaded(options: Options = {}) {
	const s = setup(options);
	s.tap();
	for (let turn = 0; turn < 30; turn += 1) await Promise.resolve();
	return s;
}

test('fetches nothing before the first input or where there is no Web Audio', async () => {
	const before = setup();
	before.sound.play('goal');
	before.sound.startMusic();
	const silent = await loaded({ noAudio: true });

	expect([before.fetched, silent.fetched]).toEqual([[], []]);
});

test('fetches the list once after the first input, then each file, from the site itself', async () => {
	const s = await loaded();
	s.tap();

	expect(s.fetched).toEqual([LIST_PATH, ...ROLES.map(pathOf)]);
});

test.each([
	['whistle', 'whistle'],
	['goal', 'goal-roar'],
	['kick', 'kick']
] as const)('play(%s) plays the %s file and no tone', async (name, role) => {
	const s = await loaded();

	s.sound.play(name);
	s.sound.play(name);

	expect(s.context.playing.map((p) => p.buffer?.length)).toEqual([bytesOf(role), bytesOf(role)]);
	expect(s.context.tones).toBe(0);
	expect(s.fetched.filter((p) => p === pathOf(role))).toHaveLength(1);
});

test.each(['right', 'wrong'] as const)('%s stays a tone', async (name) => {
	const s = await loaded();

	s.sound.play(name);

	expect(s.context.tones).toBeGreaterThan(0);
	expect(s.context.sources).toHaveLength(0);
});

test('match and calm loop the music-match file, calm quieter', async () => {
	const match = await loaded();
	match.sound.startMusic('match');
	const calm = await loaded();
	calm.sound.startMusic('calm');

	const files = [match, calm].map((s) => s.context.playing.map((p) => [p.buffer?.length, p.loop]));
	expect(files).toEqual([[[bytesOf('music-match'), true]], [[bytesOf('music-match'), true]]]);
	expect(calm.context.levels[0]).toBeLessThan(match.context.levels[0] ?? 0);
});

test('while the files load, sounds and music are tones, and the music then moves to the file', async () => {
	const s = setup();
	s.sound.startMusic();
	s.tap();
	s.sound.play('goal');
	const tonesBefore = s.context.tones;
	for (let turn = 0; turn < 30; turn += 1) await Promise.resolve();

	expect(tonesBefore).toBeGreaterThan(0);
	expect(s.context.playing.map((p) => p.loop)).toEqual([true]);
});

test.each([
	['the list fails to load', { list: 'fail' }],
	['the list is not ok', { list: { ok: false } }],
	['the list is not JSON', { list: { json: () => Promise.reject(new Error('html')) } }],
	['the list has the wrong shape', { list: { json: () => Promise.resolve({ sounds: 'no' }) } }],
	['the file fails to load', { badFile: pathOf('goal-roar') }]
] as const)('plays the tone when %s', async (_reason, options) => {
	const s = await loaded(options);

	s.sound.play('goal');

	expect(s.context.tones).toBeGreaterThan(0);
	expect(s.context.sources).toHaveLength(0);
});

test('a file that will not decode uses its tone and the others still play', async () => {
	const s = setup();
	s.context.badDecode.add(bytesOf('kick'));
	s.tap();
	for (let turn = 0; turn < 30; turn += 1) await Promise.resolve();

	s.sound.play('kick');
	const kickTones = s.context.tones;
	s.sound.play('whistle');

	expect(kickTones).toBeGreaterThan(0);
	expect(s.context.playing).toHaveLength(1);
});

test('a uri outside sounds/ is never fetched', async () => {
	const uris = ['https://example.com/kick.mp3', '../players.json', '/sounds/whistle.mp3'];
	const sounds = [...uris, 'sounds/crowd.mp3'].map((uri) => ({ role: 'crowd', uri }));
	const s = await loaded({ list: { json: () => Promise.resolve({ sounds }) } });

	expect(s.fetched).toEqual([LIST_PATH, pathOf('crowd')]);
});

test('muting, switching off and a hidden page stop the files', async () => {
	const s = await loaded();
	s.sound.startMusic();
	s.sound.play('goal');
	s.sound.setSounds(false);
	const afterSounds = s.context.playing.length;
	s.setHidden(true);
	const whileHidden = s.context.playing.length;
	s.setHidden(false);
	const afterShown = s.context.playing.length;
	s.sound.setMusic(false);

	expect([afterSounds, whileHidden, afterShown, s.context.playing.length]).toEqual([1, 0, 1, 0]);
});

test('plays no file while Sounds is off', async () => {
	const s = await loaded();
	s.sound.setSounds(false);

	s.sound.play('goal');

	expect(s.context.sources).toHaveLength(0);
});
