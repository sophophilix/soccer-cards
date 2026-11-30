import { expect, test } from 'vitest';
import { setup } from './sound-fakes.ts';

test('music fades in over 2 seconds from silence', () => {
	const s = setup();
	s.tap();
	s.context.currentTime = 10;

	s.sound.startMusic();

	expect(s.context.events).toContainEqual({ kind: 'set', value: 0, time: 10 });
	expect(s.context.ramps).toContainEqual({ value: 1, time: 12 });
});

test('stopMusic fades out over 1.5 seconds and stops the source after the fade', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	const playing = s.context.running.length;
	s.context.currentTime = 5;

	s.sound.stopMusic();
	const during = s.context.running.length;
	s.elapse(1.5);

	expect(s.context.ramps).toContainEqual({ value: 0, time: 6.5 });
	expect(during).toBe(playing);
	expect(s.context.running).toHaveLength(0);
});

test('switching Music off fades out over 1.5 seconds', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.context.currentTime = 5;

	s.sound.setMusic(false);

	expect(s.context.ramps).toContainEqual({ value: 0, time: 6.5 });
});

test('a hidden page fades the music out and a shown page fades it in', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.context.currentTime = 5;

	s.setHidden(true);
	s.elapse(1.5);
	s.setHidden(false);

	expect(s.context.ramps).toContainEqual({ value: 0, time: 6.5 });
	expect(s.context.ramps).toContainEqual({ value: 1, time: 8.5 });
});

test('changing the tune changes the level over 1 second for a file without a restart', async () => {
	const s = setup({ withFiles: true });
	s.tap();
	await new Promise((resolve) => setTimeout(resolve, 0));
	s.sound.startMusic('match');
	s.context.currentTime = 5;
	const starts = s.context.sources.length;

	s.sound.startMusic('calm');

	expect(s.context.ramps).toContainEqual({ value: 0.07, time: 6 });
	expect(s.context.sources).toHaveLength(starts);
});

test('a start during a fade-out fades back in and does not play twice', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	const once = s.context.running.length;
	s.sound.stopMusic();
	s.elapse(0.5);

	s.sound.startMusic();
	s.elapse(5);

	expect(s.context.running).toHaveLength(once);
	expect(s.context.ramps).toContainEqual({ value: 1, time: 2.5 });
});
