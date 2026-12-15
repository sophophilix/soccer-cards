import { STATE_KEY } from '../state/player-store.ts';
import type { ItemStorage } from '../state/player-store.ts';

/** Where the Music and Sounds choices are kept. "Start again" removes it with the saved game. */
export const SOUND_KEY = `${STATE_KEY}:sound`;

/** The three switches a player sets, kept on the device. */
export interface SoundSettings {
	readonly music: boolean;
	readonly sounds: boolean;
	readonly buzz: boolean;
	/** Reads the saved choices, once. Anything missing or unreadable stays on. */
	readonly load: () => void;
	readonly setMusic: (on: boolean) => void;
	readonly setSounds: (on: boolean) => void;
	readonly setBuzz: (on: boolean) => void;
	/** Reads the saved choices again. Anything missing or unreadable goes back to on. */
	readonly reload: () => void;
}

interface Choices {
	music: boolean;
	sounds: boolean;
	buzz: boolean;
}

function readChoices(storage: ItemStorage | undefined): Choices {
	const choices = { music: true, sounds: true, buzz: true };
	try {
		const parsed: unknown = JSON.parse(storage?.getItem(SOUND_KEY) ?? 'null');
		if (typeof parsed !== 'object' || parsed === null) return choices;
		const found = parsed as { music?: unknown; sounds?: unknown; buzz?: unknown };
		if (typeof found.music === 'boolean') choices.music = found.music;
		if (typeof found.sounds === 'boolean') choices.sounds = found.sounds;
		if (typeof found.buzz === 'boolean') choices.buzz = found.buzz;
	} catch {
		// Missing, unreadable or private storage: the defaults stand.
	}
	return choices;
}

/** Creates the switches. Storage is first asked for on `load`, never while prerendering. */
export function createSoundSettings(getStorage: () => ItemStorage | undefined): SoundSettings {
	let music = $state(true);
	let sounds = $state(true);
	let buzz = $state(true);
	let loaded = false;

	const load = (): void => {
		if (loaded) return;
		loaded = true;
		const choices = readChoices(getStorage());
		music = choices.music;
		sounds = choices.sounds;
		buzz = choices.buzz;
	};

	/** Merges one changed choice into what is stored, so the others are never erased. */
	const save = (changed: Partial<Choices>): void => {
		try {
			const storage = getStorage();
			storage?.setItem(SOUND_KEY, JSON.stringify({ ...readChoices(storage), ...changed }));
		} catch {
			// Storage that throws still lets the switches work for this visit.
		}
	};

	return {
		get music() {
			return music;
		},
		get sounds() {
			return sounds;
		},
		get buzz() {
			return buzz;
		},
		load,
		reload() {
			loaded = false;
			load();
		},
		setMusic(on) {
			load();
			music = on;
			save({ music: on });
		},
		setSounds(on) {
			load();
			sounds = on;
			save({ sounds: on });
		},
		setBuzz(on) {
			load();
			buzz = on;
			save({ buzz: on });
		}
	};
}
