// The sounds the browser makes itself with oscillators, as plain data. No audio file is needed,
// so nothing is downloaded and no licence applies. The player (T-0217) plays them.

/** The wave an oscillator makes. */
type Wave = 'sine' | 'square' | 'triangle';

/** One note: when it starts after the sound does, how long it lasts, and how loud it is (0 to 1). */
export interface Note {
	readonly hz: number;
	readonly atMs: number;
	readonly durationMs: number;
	readonly wave: Wave;
	readonly level: number;
}

/** The effects a screen can ask for. */
export type SoundName = 'whistle' | 'kick' | 'right' | 'wrong';

/** One bar of a tune, played again and again. */
export interface Tune {
	readonly barMs: number;
	readonly notes: readonly Note[];
}

/** How loud sounds are. */
export const SOUND_LEVEL = 0.2;
/** How loud music is. It stays under the sounds and the commentary. */
export const MUSIC_LEVEL = 0.05;
/** The most any one sound may last. */
export const MAX_SOUND_MS = 1500;

function note(hz: number, atMs: number, durationMs: number, wave: Wave, level = 1): Note {
	return { hz, atMs, durationMs, wave, level };
}

/** Each sound as the notes that make it. */
export const SOUNDS = {
	whistle: [note(2200, 0, 260, 'sine'), note(2400, 300, 380, 'sine')],
	kick: [note(160, 0, 120, 'sine'), note(90, 40, 100, 'sine', 0.8)],
	right: [note(784, 0, 160, 'sine'), note(1047, 140, 320, 'sine')],
	wrong: [note(220, 0, 200, 'triangle'), note(165, 180, 360, 'triangle')]
} as const satisfies Record<SoundName, readonly Note[]>;

/** The tunes a screen can ask for. */
export type TuneName = 'match' | 'calm';

/** The looping tunes: a brisk one for the card match and a slow, soft one for the other games. */
export const TUNES = {
	match: {
		barMs: 2000,
		notes: [
			note(262, 0, 220, 'square', 0.6),
			note(330, 250, 220, 'square', 0.6),
			note(392, 500, 220, 'square', 0.6),
			note(330, 750, 220, 'square', 0.6),
			note(440, 1000, 220, 'square', 0.6),
			note(392, 1250, 220, 'square', 0.6),
			note(330, 1500, 220, 'square', 0.6),
			note(392, 1750, 220, 'square', 0.6)
		]
	},
	calm: {
		barMs: 4000,
		notes: [
			note(262, 0, 900, 'sine', 0.5),
			note(330, 1000, 900, 'sine', 0.5),
			note(392, 2000, 900, 'sine', 0.5),
			note(330, 3000, 900, 'sine', 0.5)
		]
	}
} as const satisfies Record<TuneName, Tune>;

/** How long a sound lasts, from its start to the end of its last note. */
export function soundLengthMs(name: SoundName): number {
	return Math.max(...SOUNDS[name].map((n) => n.atMs + n.durationMs));
}

/** How long a sound lasts, in seconds: the decoded file's length, or the tone's. */
export function soundSeconds(name: SoundName, file: object | undefined): number {
	if (file !== undefined && 'duration' in file && typeof file.duration === 'number') {
		return file.duration;
	}
	return soundLengthMs(name) / 1000;
}
