import { browserStorage } from '../state/player-store.ts';
import { createSoundSettings } from './settings.svelte.ts';
import { createSound } from './sound.svelte.ts';
import type { ContextLike, Sound } from './sound.svelte.ts';

type ContextConstructor = new () => ContextLike;
interface AudioWindow {
	AudioContext?: ContextConstructor;
	webkitAudioContext?: ContextConstructor;
}

/** Makes the browser's audio context, or nothing where there is no Web Audio. */
export function makeContext(): ContextLike | undefined {
	const audio = window as unknown as AudioWindow;
	const Context = audio.AudioContext ?? audio.webkitAudioContext;
	return Context === undefined ? undefined : new Context();
}

let player: Sound | undefined;

/**
 * The site's one sound player. Made on first use, so prerendering never touches `window`.
 * It is not listening yet: the caller must call `listen()` once, in the browser.
 */
export function getSoundPlayer(): Sound {
	player ??= createSound({
		settings: createSoundSettings(browserStorage),
		createContext: makeContext,
		fetchFile: (path) => fetch(path),
		input: window,
		page: { isHidden: () => document.hidden, events: document }
	});
	return player;
}

/** Forgets the player, for tests. */
export function resetSoundPlayer(): void {
	player = undefined;
}
