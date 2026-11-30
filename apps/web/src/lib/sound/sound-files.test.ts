import { expect, test } from 'vitest';
import { createSoundSettings } from './settings.svelte.ts';
import { createSound } from './sound.svelte.ts';
import type { BufferSourceLike, ContextLike, OscillatorLike } from './sound.svelte.ts';

const ROLES = ['crowd', 'goal-roar', 'kick', 'music-match', 'whistle'] as const;
const LIST = { sounds: ROLES.map((role) => ({ role, uri: `sounds/${role}.mp3` })) };

/** Each fake file is as many bytes as its place in ROLES plus one, so a test can tell them apart. */
const bytesOf = (role: (typeof ROLES)[number]): number => ROLES.indexOf(role) + 1;

class FakeSource implements BufferSourceLike {
	buffer: { length: number } | null = null;
	loop = false;
	onended: (() => void) | null = null;
	started = false;
	stopped = false;
	connect = () => undefined;
	disconnect = () => undefined;
	start = () => {
		this.started = true;
	};
	stop = (when: number) => {
		if (when <= 0) this.stopped = true;
	};
}

class FakeContext implements ContextLike {
	currentTime = 0;
	destination = {};
	state = 'running';
	readonly levels: number[] = [];
	readonly oscillators: OscillatorLike[] = [];
	readonly sources: FakeSource[] = [];
	badDecode = new Set<number>();
	resume = () => Promise.resolve();
	createOscillator(): OscillatorLike {
		const oscillator: OscillatorLike = {
			type: 'sine',
			frequency: { setValueAtTime: () => undefined },
			onended: null,
			connect: () => undefined,
			disconnect: () => undefined,
			start: () => undefined,
			stop: () => undefined
		};
		this.oscillators.push(oscillator);
		return oscillator;
	}
	createGain() {
		return {
			gain: {
				setValueAtTime: (value: number) => {
					this.levels.push(value);
				},
				linearRampToValueAtTime: () => undefined
			},
			connect: () => undefined,
			disconnect: () => undefined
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

interface Reply {
	readonly ok?: boolean;
	readonly json?: () => Promise<unknown>;
}

function setup(options: { list?: Reply | 'fail'; badFile?: string; noAudio?: boolean } = {}) {
	const context = new FakeContext();
	const input = new EventTarget();
	const page = { hidden: false, events: new EventTarget() };
	const fetched: string[] = [];
	const sound = createSound({
		settings: createSoundSettings(() => undefined),
		createContext: () => (options.noAudio === true ? undefined : context),
		fetchFile: (path) => {
			fetched.push(path);
			if (path === '/api/v1/sounds.json') {
				const list = options.list ?? { json: () => Promise.resolve(LIST) };
				return list === 'fail'
					? Promise.reject(new Error('offline'))
					: Promise.resolve({ ok: true, ...list, arrayBuffer: () => Promise.reject(new Error()) });
			}
			const role = ROLES.find((r) => path === `/api/v1/sounds/${r}.mp3`);
			if (role === undefined || path === options.badFile) return Promise.reject(new Error('404'));
			return Promise.resolve({
				ok: true,
				json: () => Promise.reject(new Error('not json')),
				arrayBuffer: () => Promise.resolve(new ArrayBuffer(bytesOf(role)))
			});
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

async function settle(): Promise<void> {
	for (let turn = 0; turn < 30; turn += 1) await Promise.resolve();
}

async function loaded(options: Parameters<typeof setup>[0] = {}) {
	const s = setup(options);
	s.tap();
	await settle();
	return s;
}

test('fetches nothing before the first input', async () => {
	const s = setup();
	s.sound.play('goal');
	s.sound.startMusic();
	await settle();

	expect(s.fetched).toEqual([]);
});

test('fetches the list once after the first input, then each file, from the site itself', async () => {
	const s = await loaded();
	s.tap();
	await settle();

	expect(s.fetched).toEqual([
		'/api/v1/sounds.json',
		...ROLES.map((role) => `/api/v1/sounds/${role}.mp3`)
	]);
});

test('fetches nothing where there is no Web Audio', async () => {
	const s = await loaded({ noAudio: true });

	expect(s.fetched).toEqual([]);
});

test.each([
	['whistle', 'whistle'],
	['goal', 'goal-roar'],
	['kick', 'kick']
] as const)('play(%s) plays the %s file and no tone', async (name, role) => {
	const s = await loaded();

	s.sound.play(name);

	expect(s.context.playing.map((p) => p.buffer?.length)).toEqual([bytesOf(role)]);
	expect(s.context.oscillators).toHaveLength(0);
});

test.each(['right', 'wrong'] as const)('%s stays a tone', async (name) => {
	const s = await loaded();

	s.sound.play(name);

	expect(s.context.oscillators.length).toBeGreaterThan(0);
	expect(s.context.sources).toHaveLength(0);
});

test('a file is fetched and decoded once, however often it plays', async () => {
	const s = await loaded();

	s.sound.play('goal');
	s.sound.play('goal');

	expect(s.fetched.filter((p) => p.endsWith('goal-roar.mp3'))).toHaveLength(1);
	expect(s.context.sources).toHaveLength(2);
});

test('match and calm both loop the music-match file', async () => {
	const match = await loaded();
	match.sound.startMusic('match');
	const calm = await loaded();
	calm.sound.startMusic('calm');

	const files = [match, calm].map((s) => s.context.playing.map((p) => [p.buffer?.length, p.loop]));
	expect(files).toEqual([[[bytesOf('music-match'), true]], [[bytesOf('music-match'), true]]]);
});

test('calm plays quieter than match', async () => {
	const match = await loaded();
	match.sound.startMusic('match');
	const calm = await loaded();
	calm.sound.startMusic('calm');

	expect(calm.context.levels[0]).toBeLessThan(match.context.levels[0] ?? 0);
});

test('music asked for while the files load starts as a tone and moves to the file', async () => {
	const s = setup();
	s.sound.startMusic();
	s.tap();
	const asTone = s.context.oscillators.length;
	await settle();

	expect(asTone).toBeGreaterThan(0);
	expect(s.context.playing.map((p) => p.loop)).toEqual([true]);
});

test('a play call while the files load plays the tone', () => {
	const s = setup();
	s.tap();

	s.sound.play('goal');

	expect(s.context.oscillators.length).toBeGreaterThan(0);
	expect(s.context.sources).toHaveLength(0);
});

test.each([
	['the list fails to load', { list: 'fail' }],
	['the list is not ok', { list: { ok: false } }],
	['the list is not JSON', { list: { json: () => Promise.reject(new Error('html')) } }],
	['the list has the wrong shape', { list: { json: () => Promise.resolve({ sounds: 'no' }) } }],
	['the file fails to load', { badFile: '/api/v1/sounds/goal-roar.mp3' }]
] as const)('plays the tone when %s', async (_reason, options) => {
	const s = await loaded(options);

	s.sound.play('goal');

	expect(s.context.oscillators.length).toBeGreaterThan(0);
	expect(s.context.sources).toHaveLength(0);
});

test('plays the tone when the file will not decode', async () => {
	const s = setup();
	s.context.badDecode.add(bytesOf('kick'));
	s.tap();
	await settle();

	s.sound.play('kick');

	expect(s.context.oscillators.length).toBeGreaterThan(0);
});

test('one bad file does not stop the others', async () => {
	const s = await loaded({ badFile: '/api/v1/sounds/kick.mp3' });

	s.sound.play('whistle');

	expect(s.context.playing).toHaveLength(1);
});

test('a uri outside sounds/ is never fetched', async () => {
	const list = {
		sounds: [
			{ role: 'kick', uri: 'https://example.com/kick.mp3' },
			{ role: 'goal-roar', uri: '../players.json' },
			{ role: 'whistle', uri: '/sounds/whistle.mp3' },
			{ role: 'crowd', uri: 'sounds/crowd.mp3' }
		]
	};
	const s = await loaded({ list: { json: () => Promise.resolve(list) } });

	expect(s.fetched).toEqual(['/api/v1/sounds.json', '/api/v1/sounds/crowd.mp3']);
});

test('Sounds off stops a playing file', async () => {
	const s = await loaded();
	s.sound.play('goal');

	s.sound.setSounds(false);

	expect(s.context.playing).toHaveLength(0);
});

test('Music off and stopMusic stop the music file', async () => {
	const s = await loaded();
	s.sound.startMusic();
	s.sound.setMusic(false);
	const afterOff = s.context.playing.length;
	s.sound.setMusic(true);
	s.sound.stopMusic();

	expect([afterOff, s.context.playing.length]).toEqual([0, 0]);
});

test('a hidden page stops the files and the music returns when shown', async () => {
	const s = await loaded();
	s.sound.startMusic();
	s.sound.play('goal');

	s.setHidden(true);
	const whileHidden = s.context.playing.length;
	s.setHidden(false);

	expect(whileHidden).toBe(0);
	expect(s.context.playing.map((p) => p.loop)).toEqual([true]);
});

test('plays no file while Sounds is off', async () => {
	const s = await loaded();
	s.sound.setSounds(false);

	s.sound.play('goal');

	expect(s.context.sources).toHaveLength(0);
});
