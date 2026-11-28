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

const TUNE_NAMES = Object.keys(TUNES) as TuneName[];

test('the tunes are match and calm', () => {
	expect([...TUNE_NAMES].sort()).toEqual(['calm', 'match']);
});

for (const name of TUNE_NAMES) {
	const tune = TUNES[name];

	test(`the ${name} tune keeps every note inside its bar`, () => {
		const ends = tune.notes.map((n) => n.atMs + n.durationMs);

		expect(Math.max(...ends)).toBeLessThanOrEqual(tune.barMs);
	});

	test(`the ${name} tune starts every note inside its bar`, () => {
		expect(Math.min(...tune.notes.map((n) => n.atMs))).toBeGreaterThanOrEqual(0);
	});

	test(`the ${name} tune is quieter than every sound`, () => {
		const loudestMusic = MUSIC_LEVEL * Math.max(...tune.notes.map((n) => n.level));
		const quietestSound =
			SOUND_LEVEL * Math.min(...NAMES.flatMap((s) => SOUNDS[s].map((n) => n.level)));

		expect(loudestMusic).toBeLessThan(quietestSound);
	});
}

test('the calm tune is a different, slower tune than the match tune', () => {
	expect(TUNES.calm.barMs).toBeGreaterThan(TUNES.match.barMs);
	expect(TUNES.calm.notes.map((n) => n.hz)).not.toEqual(TUNES.match.notes.map((n) => n.hz));
});

test('music is quieter than sounds', () => {
	expect(MUSIC_LEVEL).toBeLessThan(SOUND_LEVEL);
});
