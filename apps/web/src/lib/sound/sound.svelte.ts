import type { SoundSettings } from './settings.svelte.ts';
import {
	CALM_FILE_MUSIC_LEVEL,
	EFFECT_ROLES,
	FILE_MUSIC_LEVEL,
	MUSIC_ROLE,
	loadSounds
} from './sound-files.ts';
import type { FetchFile } from './sound-files.ts';
import { MUSIC_LEVEL, SOUNDS, SOUND_LEVEL, TUNES } from './tones.ts';
import type { Note, SoundName, TuneName } from './tones.ts';

const MS_PER_SECOND = 1000;
const FADE_FLOOR = 0.0001;

/** The part of an oscillator the module uses. The browser's own oscillator fits it. */
export interface OscillatorLike {
	type: OscillatorType;
	readonly frequency: { setValueAtTime(value: number, time: number): unknown };
	onended: ((event: Event) => void) | null;
	connect(destination: object): unknown;
	disconnect(): unknown;
	start(when: number): void;
	stop(when: number): void;
}
/** The part of a buffer source the module uses. The browser's own source fits it. */
export interface BufferSourceLike {
	buffer: object | null;
	loop: boolean;
	onended: ((event: Event) => void) | null;
	connect(destination: object): unknown;
	disconnect(): unknown;
	start(when: number): void;
	stop(when: number): void;
}
interface GainLike {
	readonly gain: {
		setValueAtTime(value: number, time: number): unknown;
		linearRampToValueAtTime(value: number, time: number): unknown;
	};
	connect(destination: object): unknown;
	disconnect(): unknown;
}
export interface ContextLike {
	readonly currentTime: number;
	readonly destination: object;
	readonly state: string;
	resume(): Promise<void>;
	createOscillator(): OscillatorLike;
	createGain(): GainLike;
	/** Both are missing from a context that can't play files. The tones play instead. */
	createBufferSource?(): BufferSourceLike;
	decodeAudioData?(data: ArrayBuffer): Promise<object>;
}

/** What the module needs from the browser, so a test can pass fakes. */
export interface SoundDeps {
	readonly settings: SoundSettings;
	/** Makes the audio context, or returns nothing where there is no Web Audio. */
	readonly createContext: () => ContextLike | undefined;
	/** Fetches a path from the site's own origin, for the sound files. */
	readonly fetchFile?: FetchFile;
	/** Gets the first `pointerdown` or `keydown`. */
	readonly input: EventTarget;
	readonly page: { readonly isHidden: () => boolean; readonly events: EventTarget };
}

/** The sound module a screen uses. */
export interface Sound {
	readonly music: boolean;
	readonly sounds: boolean;
	readonly listen: () => void;
	readonly setMusic: (on: boolean) => void;
	readonly setSounds: (on: boolean) => void;
	readonly play: (name: SoundName) => void;
	readonly startMusic: (name?: TuneName) => void;
	readonly stopMusic: () => void;
}

/** Plays notes through a bus and remembers the oscillators, so they can all be stopped at once. */
function createVoice(context: ContextLike, level: number) {
	const bus = context.createGain();
	bus.gain.setValueAtTime(level, context.currentTime);
	bus.connect(context.destination);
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

/** Creates a sound module. Nothing touches the browser until `listen` is called. */
export function createSound(deps: SoundDeps): Sound {
	const { settings } = deps;
	let wantedTune: TuneName | undefined;
	let playingTune: TuneName | undefined;
	let context: ContextLike | undefined;
	let tune: Voice | undefined;
	let effects: Voice | undefined;
	let tuneIsFile = false;
	const files: Record<string, object | undefined> = {};

	const stopTune = (): void => {
		tune?.stop();
		tune = undefined;
		playingTune = undefined;
	};
	const stopEffects = (): void => {
		effects?.stop();
		effects = undefined;
	};

	const playBar = (voice: Voice, name: TuneName, from: number): void => {
		const { barMs, notes } = TUNES[name];
		for (const n of notes) voice.note(n, from);
		voice.clock(from, barMs, () => {
			if (tune === voice) playBar(voice, name, from + barMs / MS_PER_SECOND);
		});
	};

	const beginMusic = (): void => {
		if (context === undefined || wantedTune === undefined || !settings.music) return;
		if (tune !== undefined || deps.page.isHidden()) return;
		playingTune = wantedTune;
		const musicFile = files[MUSIC_ROLE];
		tuneIsFile = musicFile !== undefined;
		if (musicFile !== undefined) {
			tune = createVoice(context, wantedTune === 'calm' ? CALM_FILE_MUSIC_LEVEL : FILE_MUSIC_LEVEL);
			tune.file(musicFile, true);
			return;
		}
		tune = createVoice(context, MUSIC_LEVEL);
		playBar(tune, wantedTune, context.currentTime);
	};

	const onDecoded = (role: string, buffer: object): void => {
		files[role] = buffer;
		if (role !== MUSIC_ROLE || tune === undefined || tuneIsFile) return;
		stopTune();
		beginMusic();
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
		play(name) {
			if (context === undefined || !settings.sounds || deps.page.isHidden()) return;
			effects ??= createVoice(context, SOUND_LEVEL);
			const role = EFFECT_ROLES[name];
			const file = role === undefined ? undefined : files[role];
			if (file !== undefined) {
				effects.file(file, false);
				return;
			}
			for (const n of SOUNDS[name]) effects.note(n, context.currentTime);
		},
		startMusic(name = 'match') {
			wantedTune = name;
			if (playingTune !== name) stopTune();
			beginMusic();
		},
		stopMusic() {
			wantedTune = undefined;
			stopTune();
		}
	};
}
