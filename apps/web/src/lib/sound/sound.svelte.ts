import {
	DUCKING_SOUNDS,
	DUCK_DOWN_S,
	DUCK_LEVEL,
	DUCK_UP_S,
	MUSIC_FADE_IN_S,
	MUSIC_FADE_OUT_S,
	MUSIC_LEVEL_CHANGE_S,
	createRamp
} from './fades.ts';
import type { Ramp } from './fades.ts';
import type { BufferSourceLike, ContextLike, OscillatorLike } from './audio-types.ts';
export type { BufferSourceLike, ContextLike, OscillatorLike };
import type { SoundSettings } from './settings.svelte.ts';
import {
	CALM_FILE_MUSIC_LEVEL,
	EFFECT_ROLES,
	FILE_MUSIC_LEVEL,
	MUSIC_ROLE,
	loadCommentary,
	loadSounds
} from './sound-files.ts';
import type { FetchFile } from './sound-files.ts';
import { clipSeconds, createSpeech } from './speech.ts';
import { MUSIC_LEVEL, SOUNDS, SOUND_LEVEL, TUNES, soundLengthMs } from './tones.ts';
import type { Note, SoundName, TuneName } from './tones.ts';

const MS_PER_SECOND = 1000;
const FADE_FLOOR = 0.0001;

/** What the module needs from the browser, so a test can pass fakes. */
export interface SoundDeps {
	readonly settings: SoundSettings;
	/** Makes the audio context, or returns nothing where there is no Web Audio. */
	readonly createContext: () => ContextLike | undefined;
	readonly fetchFile?: FetchFile;
	/** Gets the first `pointerdown` or `keydown`. */
	readonly input: EventTarget;
	/** Runs `fn` after `ms` and returns a way to cancel it. Defaults to `setTimeout`. */
	readonly later?: (fn: () => void, ms: number) => () => void;
	readonly page: { readonly isHidden: () => boolean; readonly events: EventTarget };
}

/** The sound module a screen uses. */
export interface Sound {
	readonly music: boolean;
	readonly sounds: boolean;
	readonly buzz: boolean;
	readonly listen: () => void;
	readonly setMusic: (on: boolean) => void;
	readonly setSounds: (on: boolean) => void;
	readonly setBuzz: (on: boolean) => void;
	readonly play: (name: SoundName) => void;
	readonly startMusic: (name?: TuneName) => void;
	readonly stopMusic: () => void;
	/** Says a lead line, then a second line. `cutIn` stops what is said and starts at once. */
	readonly say: (lead: string, second?: string, options?: { readonly cutIn?: boolean }) => void;
	/** Stops what is said and drops what waits. */
	readonly hush: () => void;
}

/** Plays notes through a bus and remembers the oscillators, so they can all be stopped at once. */
function createVoice(context: ContextLike, level: number, destination: object) {
	const bus = context.createGain();
	const busLevel = createRamp(bus.gain, () => context.currentTime, level);
	bus.connect(destination);
	let running: (OscillatorLike | BufferSourceLike)[] = [];
	const forget = (o: OscillatorLike | BufferSourceLike): void => {
		running = running.filter((r) => r !== o);
	};
	const addOscillator = (hz: number, wave: Note['wave'], at: number, end: number, peak: number) => {
		const oscillator = context.createOscillator();
		const envelope = context.createGain();
		oscillator.type = wave;
		oscillator.frequency.setValueAtTime(hz, at);
		envelope.gain.setValueAtTime(peak, at);
		envelope.gain.linearRampToValueAtTime(FADE_FLOOR, end);
		oscillator.connect(envelope);
		envelope.connect(bus);
		running.push(oscillator);
		oscillator.onended = () => {
			forget(oscillator);
		};
		oscillator.start(at);
		oscillator.stop(end);
		return oscillator;
	};
	return {
		busLevel,
		note(n: Note, from: number): void {
			const at = from + n.atMs / MS_PER_SECOND;
			addOscillator(n.hz, n.wave, at, at + n.durationMs / MS_PER_SECOND, n.level);
		},
		clock(from: number, durationMs: number, onEnd: () => void): void {
			const oscillator = addOscillator(
				0,
				'sine',
				from,
				from + durationMs / MS_PER_SECOND,
				FADE_FLOOR
			);
			oscillator.onended = () => {
				forget(oscillator);
				onEnd();
			};
		},
		file(buffer: object, loop: boolean): void {
			const source = context.createBufferSource?.();
			if (source === undefined) return;
			source.buffer = buffer;
			source.loop = loop;
			source.connect(bus);
			running.push(source);
			source.onended = () => {
				forget(source);
			};
			source.start(context.currentTime);
		},
		stop(): void {
			for (const oscillator of running) {
				oscillator.onended = null;
				oscillator.stop(0);
			}
			running = [];
			bus.disconnect();
		}
	};
}

type Voice = ReturnType<typeof createVoice>;

/** The music: a voice behind a fade gain and a dip gain. */
interface Music {
	name: TuneName;
	readonly isFile: boolean;
	readonly voice: Voice;
	readonly fade: Ramp;
	readonly duck: Ramp;
	readonly gains: readonly { disconnect(): unknown }[];
	done: boolean;
	cancelStop: (() => void) | undefined;
}

const fileLevel = (name: TuneName): number =>
	name === 'calm' ? CALM_FILE_MUSIC_LEVEL : FILE_MUSIC_LEVEL;

const defaultLater = (fn: () => void, ms: number): (() => void) => {
	const handle = setTimeout(fn, ms);
	return () => {
		clearTimeout(handle);
	};
};

/** How long a sound lasts, in seconds: the decoded file's length, or the tone's. */
function soundSeconds(name: SoundName, file: object | undefined): number {
	if (file !== undefined && 'duration' in file && typeof file.duration === 'number') {
		return file.duration;
	}
	return soundLengthMs(name) / MS_PER_SECOND;
}

/** Creates a sound module. Nothing touches the browser until `listen` is called. */
export function createSound(deps: SoundDeps): Sound {
	const { settings } = deps;
	let wantedTune: TuneName | undefined;
	let context: ContextLike | undefined;
	let tune: Music | undefined;
	let effects: Voice | undefined;
	let dip: { until: number; cancel: () => void } | undefined;
	let leaving: Music[] = [];
	let talking = false;
	const files: Record<string, object | undefined> = {};
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a plain lookup of decoded clips, not state
	const clips = new Map<string, object>();
	const later = deps.later ?? defaultLater;

	const clearDip = (): void => {
		dip?.cancel();
		dip = undefined;
	};
	const finish = (music: Music): void => {
		music.done = true;
		music.voice.stop();
		for (const gain of music.gains) gain.disconnect();
		leaving = leaving.filter((m) => m !== music);
	};
	/** Fades the music out and stops its source after the fade. Nothing stops with a click. */
	const stopTune = (): void => {
		const music = tune;
		if (music === undefined) return;
		tune = undefined;
		clearDip();
		music.fade.to(0, MUSIC_FADE_OUT_S);
		leaving.push(music);
		music.cancelStop = later(() => {
			finish(music);
		}, MUSIC_FADE_OUT_S * MS_PER_SECOND);
	};
	/** Plays the commentary. The music dips while a commentator speaks and rises when it ends. */
	const speech = createSpeech({
		later,
		start(id) {
			const buffer = clips.get(id);
			if (context === undefined || buffer === undefined) return undefined;
			const voice = createVoice(context, SOUND_LEVEL, context.destination);
			voice.file(buffer, false);
			return {
				seconds: clipSeconds(buffer),
				stop: () => {
					voice.stop();
				}
			};
		},
		onSpeaking(on) {
			talking = on;
			const level = on ? DUCK_LEVEL : 1;
			if (tune === undefined || (!on && dip !== undefined) || tune.duck.target === level) return;
			tune.duck.to(level, on ? DUCK_DOWN_S : DUCK_UP_S);
		}
	});
	const stopEffects = (): void => {
		speech.hush();
		effects?.stop();
		effects = undefined;
	};

	const playBar = (music: Music, from: number): void => {
		const { barMs, notes } = TUNES[music.name];
		for (const n of notes) music.voice.note(n, from);
		music.voice.clock(from, barMs, () => {
			if (!music.done) playBar(music, from + barMs / MS_PER_SECOND);
		});
	};

	const createMusic = (ctx: ContextLike, name: TuneName, isFile: boolean): Music => {
		const now = (): number => ctx.currentTime;
		const duckGain = ctx.createGain();
		const fadeGain = ctx.createGain();
		duckGain.connect(ctx.destination);
		fadeGain.connect(duckGain);
		const level = isFile ? fileLevel(name) : MUSIC_LEVEL;
		const music: Music = {
			name,
			isFile,
			voice: createVoice(ctx, level, fadeGain),
			fade: createRamp(fadeGain.gain, now, 0),
			duck: createRamp(duckGain.gain, now, 1),
			gains: [fadeGain, duckGain],
			done: false,
			cancelStop: undefined
		};
		music.fade.to(1, MUSIC_FADE_IN_S);
		return music;
	};

	/** Takes back a tune that is still fading out, so it fades in from where it is. */
	const reviveMusic = (name: TuneName, isFile: boolean): Music | undefined => {
		const found = leaving.find((m) => m.isFile === isFile && (isFile || m.name === name));
		if (found === undefined) return undefined;
		found.cancelStop?.();
		leaving = leaving.filter((m) => m !== found);
		found.name = name;
		found.fade.to(1, MUSIC_FADE_IN_S);
		if (found.duck.target !== 1) found.duck.to(1, DUCK_UP_S);
		if (isFile) found.voice.busLevel.to(fileLevel(name), MUSIC_LEVEL_CHANGE_S);
		return found;
	};

	const beginMusic = (): void => {
		if (context === undefined || wantedTune === undefined || !settings.music) return;
		if (tune !== undefined || deps.page.isHidden()) return;
		const musicFile = files[MUSIC_ROLE];
		const isFile = musicFile !== undefined;
		const revived = reviveMusic(wantedTune, isFile);
		if (revived !== undefined) {
			tune = revived;
			return;
		}
		tune = createMusic(context, wantedTune, isFile);
		if (musicFile !== undefined) tune.voice.file(musicFile, true);
		else playBar(tune, context.currentTime);
	};

	const onDecoded = (role: string, buffer: object): void => {
		files[role] = buffer;
		if (role !== MUSIC_ROLE || tune === undefined || tune.isFile) return;
		stopTune();
		beginMusic();
	};

	/** Dips the music for a big sound, and raises it again after the sound ends. */
	const dipMusic = (name: SoundName, file: object | undefined): void => {
		const music = tune;
		if (context === undefined || music === undefined || !DUCKING_SOUNDS.includes(name)) return;
		const until = context.currentTime + soundSeconds(name, file);
		if (dip !== undefined && dip.until >= until) return;
		clearDip();
		if (music.duck.target !== DUCK_LEVEL) music.duck.to(DUCK_LEVEL, DUCK_DOWN_S);
		const cancel = later(
			() => {
				dip = undefined;
				if (!talking) music.duck.to(1, DUCK_UP_S);
			},
			(until - context.currentTime) * MS_PER_SECOND
		);
		dip = { until, cancel };
	};

	// Safari may leave a new context suspended. A refused resume is ignored: sound just stays off.
	const wake = (): void => {
		if (context?.state !== 'suspended') return;
		context.resume().catch(() => undefined);
	};

	const unlock = (): void => {
		deps.input.removeEventListener('pointerdown', unlock);
		deps.input.removeEventListener('keydown', unlock);
		try {
			context = deps.createContext();
		} catch {
			context = undefined;
		}
		wake();
		beginMusic();
		const ready = context;
		const { fetchFile } = deps;
		if (ready?.decodeAudioData === undefined || fetchFile === undefined) return;
		const decode = ready.decodeAudioData.bind(ready);
		void loadSounds(fetchFile, decode, onDecoded);
		void loadCommentary(fetchFile, decode).then((loaded) => {
			for (const [id, buffer] of Object.entries(loaded)) clips.set(id, buffer);
		});
	};

	const onVisibility = (): void => {
		if (deps.page.isHidden()) {
			stopTune();
			stopEffects();
		} else {
			wake();
			beginMusic();
		}
	};

	return {
		get music() {
			return settings.music;
		},
		get sounds() {
			return settings.sounds;
		},
		get buzz() {
			return settings.buzz;
		},
		listen() {
			settings.load();
			deps.input.addEventListener('pointerdown', unlock);
			deps.input.addEventListener('keydown', unlock);
			deps.page.events.addEventListener('visibilitychange', onVisibility);
		},
		setMusic(on) {
			settings.setMusic(on);
			if (on) beginMusic();
			else stopTune();
		},
		setSounds(on) {
			settings.setSounds(on);
			if (!on) stopEffects();
		},
		setBuzz(on) {
			settings.setBuzz(on);
		},
		play(name) {
			if (context === undefined || !settings.sounds || deps.page.isHidden()) return;
			effects ??= createVoice(context, SOUND_LEVEL, context.destination);
			const role = EFFECT_ROLES[name];
			const file = role === undefined ? undefined : files[role];
			dipMusic(name, file);
			if (file !== undefined) {
				effects.file(file, false);
				return;
			}
			for (const n of SOUNDS[name]) effects.note(n, context.currentTime);
		},
		startMusic(name = 'match') {
			wantedTune = name;
			if (tune !== undefined && tune.name !== name) {
				if (!tune.isFile) stopTune();
				else {
					tune.name = name;
					tune.voice.busLevel.to(fileLevel(name), MUSIC_LEVEL_CHANGE_S);
				}
			}
			beginMusic();
		},
		stopMusic() {
			wantedTune = undefined;
			stopTune();
		},
		say(lead, second, options) {
			if (context === undefined || !settings.sounds || deps.page.isHidden()) return;
			speech.say(lead, second, options?.cutIn === true);
		},
		hush() {
			speech.hush();
		}
	};
}
