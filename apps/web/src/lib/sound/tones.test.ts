import { expect, test } from 'vitest';
import { MAX_SOUND_MS, MUSIC_LEVEL, SOUND_LEVEL, SOUNDS, TUNE, soundLengthMs } from './tones.ts';
import type { SoundName } from './tones.ts';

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

test('the tune keeps every note inside its bar', () => {
	const ends = TUNE.notes.map((n) => n.atMs + n.durationMs);

	expect(Math.max(...ends)).toBeLessThanOrEqual(TUNE.barMs);
});

test('the tune starts every note inside its bar', () => {
	expect(Math.min(...TUNE.notes.map((n) => n.atMs))).toBeGreaterThanOrEqual(0);
});

test('music is quieter than sounds', () => {
	expect(MUSIC_LEVEL).toBeLessThan(SOUND_LEVEL);
});
