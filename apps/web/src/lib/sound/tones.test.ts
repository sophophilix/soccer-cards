import { expect, test } from 'vitest';
import { MAX_SOUND_MS, MUSIC_LEVEL, SOUND_LEVEL, SOUNDS, TUNES, soundLengthMs } from './tones.ts';
import type { SoundName, TuneName } from './tones.ts';

const NAMES = Object.keys(SOUNDS) as SoundName[];

test('the sounds are whistle, goal, kick, right and wrong', () => {
	expect([...NAMES].sort()).toEqual(['goal', 'kick', 'right', 'whistle', 'wrong']);
});

for (const name of NAMES) {
	test(`${name} has a defined, short length`, () => {
		const length = soundLengthMs(name);

		expect(length).toBeGreaterThan(0);
		expect(length).toBeLessThanOrEqual(MAX_SOUND_MS);
	});
}

const TUNE_NAMES: readonly TuneName[] = ['match', 'calm'];

for (const name of TUNE_NAMES) {
	const tune = TUNES[name];

	test(`the ${name} tune keeps every note inside its bar`, () => {
		const ends = tune.notes.map((n) => n.atMs + n.durationMs);

		expect(Math.max(...ends)).toBeLessThanOrEqual(tune.barMs);
	});

	test(`the ${name} tune is quieter than every sound`, () => {
		const loudestMusic = MUSIC_LEVEL * Math.max(...tune.notes.map((n) => n.level));
		const quietestSound =
			SOUND_LEVEL * Math.min(...NAMES.flatMap((s) => SOUNDS[s].map((n) => n.level)));

		expect(loudestMusic).toBeLessThan(quietestSound);
	});
}

test('music is quieter than sounds', () => {
	expect(MUSIC_LEVEL).toBeLessThan(SOUND_LEVEL);
});
