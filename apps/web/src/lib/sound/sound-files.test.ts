import { describe, expect, test } from 'vitest';
import { createSoundSettings } from './settings.svelte.ts';
import { loadCommentary } from './sound-files.ts';
import type { FetchFile } from './sound-files.ts';
import { createSound } from './sound.svelte.ts';
import type { BufferSourceLike, ContextLike, OscillatorLike } from './sound.svelte.ts';

const ROLES = ['crowd', 'kick', 'music-match', 'whistle'] as const;
const LIST = { sounds: ROLES.map((role) => ({ role, uri: `sounds/${role}.mp3` })) };
const LIST_PATH = '/api/v1/sounds.json';
const pathOf = (role: string): string => `/api/v1/sounds/${role}.mp3`;
// A fake file is as many bytes as its place in ROLES plus one.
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
			gain: { setValueAtTime, linearRampToValueAtTime: none, cancelScheduledValues: none },
			connect: none,
			disconnect: none
		};
	}
	createBufferSource(): FakeSource {
		const source = new FakeSource();
		this.sources.push(source);
		return source;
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
	readonly badDecode?: boolean;
	readonly noAudio?: boolean;
}

function setup(options: Options = {}) {
	const context = new FakeContext();
	const input = new EventTarget();
	const page = { hidden: false, events: new EventTarget() };
	const fetched: string[] = [];
	const timers: { fn: () => void; cancelled: boolean }[] = [];
	if (options.badDecode === true) context.badDecode.add(bytesOf('kick'));
	const sound = createSound({
		settings: createSoundSettings(none),
		createContext: () => (options.noAudio === true ? undefined : context),
		fetchFile: (path) => {
			// The commentary has its own tests. This list holds the sound files only.
			if (!path.includes('commentary')) fetched.push(path);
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
		later: (fn) => {
			const timer = { fn, cancelled: false };
			timers.push(timer);
			return () => {
				timer.cancelled = true;
			};
		},
		page: { isHidden: () => page.hidden, events: page.events }
	});
	sound.listen();
	return {
		context,
		sound,
		fetched,
		/** Lets the fades end, so the sources they were holding stop. */
		finishFades() {
			for (const t of timers) if (!t.cancelled) t.fn();
		},
		tap: () => input.dispatchEvent(new Event('pointerdown')),
		setHidden(hidden: boolean) {
			page.hidden = hidden;
			page.events.dispatchEvent(new Event('visibilitychange'));
		}
	};
}

async function settle(): Promise<void> {
	for (let turn = 0; turn < 30; turn += 1) await Promise.resolve();
}

async function loaded(options: Options = {}) {
	const s = setup(options);
	s.tap();
	await settle();
	return s;
}

test('fetches nothing before the first input or where there is no Web Audio', async () => {
	const before = setup();
	before.sound.play('whistle');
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
	s.sound.play('whistle');
	const tonesBefore = s.context.tones;
	await settle();

	expect(tonesBefore).toBeGreaterThan(0);
	expect(s.context.playing.map((p) => p.loop)).toEqual([true]);
});

test.each([
	['the list fails to load', { list: 'fail' }],
	['the list is not JSON', { list: { json: () => Promise.reject(new Error('html')) } }],
	['the list has the wrong shape', { list: { json: () => Promise.resolve({ sounds: 'no' }) } }],
	['the file fails to load', { badFile: pathOf('kick') }],
	['the file will not decode', { badDecode: true }]
] as const)('plays the tone when %s', async (_reason, options) => {
	const s = await loaded(options);

	s.sound.play('kick');

	expect(s.context.tones).toBeGreaterThan(0);
	expect(s.context.sources).toHaveLength(0);
});

test('a goal-roar file that is still listed is ignored and never fetched', async () => {
	const sounds = [
		{ role: 'goal-roar', uri: 'sounds/goal-roar.mp3' },
		{ role: 'kick', uri: 'sounds/kick.mp3' }
	];
	const s = await loaded({ list: { json: () => Promise.resolve({ sounds }) } });

	expect(s.fetched).toEqual([LIST_PATH, pathOf('kick')]);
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
	s.sound.play('whistle');
	s.sound.setSounds(false);
	const afterSounds = s.context.playing.length;
	s.setHidden(true);
	s.finishFades();
	const whileHidden = s.context.playing.length;
	s.setHidden(false);
	const afterShown = s.context.playing.length;
	s.sound.setMusic(false);
	s.finishFades();

	expect([afterSounds, whileHidden, afterShown, s.context.playing.length]).toEqual([1, 0, 1, 0]);
});

describe('loadCommentary', () => {
	const LIST_URL = '/api/v1/commentary.json';
	const clipUrl = (name: string): string => `/api/v1/commentary/${name}.mp3`;
	const line = (id: string, uri: string) => ({ id, uri });
	const decode = (data: ArrayBuffer): Promise<object> => Promise.resolve({ size: data.byteLength });

	function files(
		list: () => Promise<unknown>,
		options: { ok?: boolean; bad?: string } = {}
	): { fetchFile: FetchFile; fetched: string[] } {
		const fetched: string[] = [];
		const fetchFile: FetchFile = (path) => {
			fetched.push(path);
			if (path === options.bad) return Promise.reject(new Error('404'));
			return Promise.resolve({
				ok: path === LIST_URL ? (options.ok ?? true) : true,
				json: list,
				arrayBuffer: () => Promise.resolve(new ArrayBuffer(path.length))
			});
		};
		return { fetchFile, fetched };
	}

	test('fetches the list and each clip from the site itself and returns them by line id', async () => {
		const lines = [
			line('goal-1', 'commentary/goal-1.mp3'),
			line('save-2', 'commentary/save-2.mp3')
		];
		const { fetchFile, fetched } = files(() => Promise.resolve({ lines }));

		const clips = await loadCommentary(fetchFile, decode);

		expect(fetched).toEqual([LIST_URL, clipUrl('goal-1'), clipUrl('save-2')]);
		expect(clips).toEqual({
			'goal-1': { size: clipUrl('goal-1').length },
			'save-2': { size: clipUrl('save-2').length }
		});
	});

	test('skips a uri that is not directly under commentary/ and never fetches it', async () => {
		const uris = [
			'https://example.com/x.mp3',
			'../players.json',
			'sounds/kick.mp3',
			'commentary/sub/dir.mp3',
			'commentary/loud.wav',
			'/commentary/abs.mp3',
			'commentary/ok.mp3'
		];
		const lines = uris.map((uri, i) => line(`line-${String(i)}`, uri));
		const { fetchFile, fetched } = files(() => Promise.resolve({ lines }));

		await loadCommentary(fetchFile, decode);

		expect(fetched).toEqual([LIST_URL, clipUrl('ok')]);
	});

	test.each([
		['the list is not JSON', files(() => Promise.reject(new Error('html')))],
		['the list has the wrong shape', files(() => Promise.resolve({ lines: 7 }))],
		['the list is not ok', files(() => Promise.resolve({ lines: [] }), { ok: false })],
		['the list is missing', files(() => Promise.resolve({}), { bad: LIST_URL })]
	])('gives no clips when %s', async (_reason, { fetchFile, fetched }) => {
		const clips = await loadCommentary(fetchFile, decode);

		expect([clips, fetched]).toEqual([{}, [LIST_URL]]);
	});

	test('skips a clip that fails to fetch or decode and loads the others', async () => {
		const lines = ['a', 'bb', 'c'].map((n) => line(n, `commentary/${n}.mp3`));
		const { fetchFile } = files(() => Promise.resolve({ lines }), { bad: clipUrl('a') });
		const decodeSome = (data: ArrayBuffer): Promise<object> =>
			data.byteLength === clipUrl('bb').length ? Promise.reject(new Error('bad')) : decode(data);

		const clips = await loadCommentary(fetchFile, decodeSome);

		expect(Object.keys(clips)).toEqual(['c']);
	});
});
