import { browserStorage } from '../state/player-store.ts';
import { createSoundSettings } from './settings.svelte.ts';
import type { SoundSettings } from './settings.svelte.ts';
import { MUSIC_LEVEL, SOUNDS, SOUND_LEVEL, TUNE } from './tones.ts';
import type { Note, SoundName } from './tones.ts';

// The one place that knows when sound may play. Screens ask; this decides. The audio context is
// made only after the player's first tap or key press, as browsers require and ADR 0015 D2 says.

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
/** The part of a gain node the module uses. */
interface GainLike {
	readonly gain: {
		setValueAtTime(value: number, time: number): unknown;
		linearRampToValueAtTime(value: number, time: number): unknown;
	};
	connect(destination: object): unknown;
	disconnect(): unknown;
}
/** The part of an audio context the module uses. The browser's own context fits it. */
export interface ContextLike {
	readonly currentTime: number;
	readonly destination: object;
	createOscillator(): OscillatorLike;
	createGain(): GainLike;
}

/** What the module needs from the browser, so a test can pass fakes. */
export interface SoundDeps {
	readonly settings: SoundSettings;
	/** Makes the audio context, or returns nothing where there is no Web Audio. */
	readonly createContext: () => ContextLike | undefined;
	/** Gets the first `pointerdown` or `keydown`. */
	readonly input: EventTarget;
	readonly page: { readonly isHidden: () => boolean; readonly events: EventTarget };
}

/** The sound module a screen uses. */
export interface Sound {
	readonly music: boolean;
	readonly sounds: boolean;
	/** Starts waiting for the first input. Safe to call again. */
	readonly listen: () => void;
	readonly setMusic: (on: boolean) => void;
	readonly setSounds: (on: boolean) => void;
	readonly play: (name: SoundName) => void;
	readonly startMusic: () => void;
	readonly stopMusic: () => void;
}

/** Plays notes through a bus and remembers the oscillators, so they can all be stopped at once. */
function createVoice(context: ContextLike, level: number) {
	const bus = context.createGain();
	bus.gain.setValueAtTime(level, context.currentTime);
	bus.connect(context.destination);
	let running: OscillatorLike[] = [];
	const forget = (oscillator: OscillatorLike): void => {
		running = running.filter((other) => other !== oscillator);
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
		/** Starts a note. */
		note(n: Note, from: number): void {
			const at = from + n.atMs / MS_PER_SECOND;
			addOscillator(n.hz, n.wave, at, at + n.durationMs / MS_PER_SECOND, n.level);
		},
		/** Starts a silent oscillator that ends with the bar, to say when to play the next. */
		clock(from: number, durationMs: number, onEnd: () => void): void {
			const end = from + durationMs / MS_PER_SECOND;
			const oscillator = addOscillator(0, 'sine', from, end, FADE_FLOOR);
			oscillator.onended = () => {
				forget(oscillator);
				onEnd();
			};
		},
		stop(): void {
			for (const oscillator of running) {
				oscillator.onended = null;
				try {
					oscillator.stop(0);
				} catch {
					// An oscillator that already ended can't be stopped again.
				}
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
	let listening = false;
	let context: ContextLike | undefined;
	let wantsMusic = false;
	let tune: Voice | undefined;
	let effects: Voice | undefined;

	const stopTune = (): void => {
		tune?.stop();
		tune = undefined;
	};
	const stopEffects = (): void => {
		effects?.stop();
		effects = undefined;
	};

	const playBar = (voice: Voice, from: number): void => {
		for (const n of TUNE.notes) voice.note(n, from);
		voice.clock(from, TUNE.barMs, () => {
			if (tune === voice) playBar(voice, from + TUNE.barMs / MS_PER_SECOND);
		});
	};

	const beginMusic = (): void => {
		if (context === undefined || !wantsMusic || !settings.music || tune !== undefined) return;
		if (deps.page.isHidden()) return;
		tune = createVoice(context, MUSIC_LEVEL);
		playBar(tune, context.currentTime);
	};

	const unlock = (): void => {
		deps.input.removeEventListener('pointerdown', unlock);
		deps.input.removeEventListener('keydown', unlock);
		try {
			context = deps.createContext();
		} catch {
			context = undefined;
		}
		beginMusic();
	};

	const onVisibility = (): void => {
		if (deps.page.isHidden()) {
			stopTune();
			stopEffects();
		} else {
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
			if (listening) return;
			listening = true;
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
			for (const n of SOUNDS[name]) effects.note(n, context.currentTime);
		},
		startMusic() {
			wantsMusic = true;
			beginMusic();
		},
		stopMusic() {
			wantsMusic = false;
			stopTune();
		}
	};
}

/** The sound module the site uses. It reads the browser only when a screen calls `listen`. */
export const sound: Sound = createSound({
	settings: createSoundSettings(browserStorage),
	createContext: () => (typeof AudioContext === 'undefined' ? undefined : new AudioContext()),
	input: typeof window === 'undefined' ? new EventTarget() : window,
	page: {
		isHidden: () => typeof document !== 'undefined' && document.hidden,
		events: typeof document === 'undefined' ? new EventTarget() : document
	}
});
