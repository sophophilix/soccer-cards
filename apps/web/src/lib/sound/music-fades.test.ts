import { expect, test } from 'vitest';
import { setup } from './sound-fakes.ts';

async function settle(): Promise<void> {
	for (let turn = 0; turn < 30; turn += 1) await Promise.resolve();
}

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
	await settle();
	s.sound.startMusic('match');
	s.context.currentTime = 5;
	const starts = s.context.sources.length;

	s.sound.startMusic('calm');

	expect(s.context.ramps).toContainEqual({ value: 0.07, time: 6 });
	expect(s.context.sources).toHaveLength(starts);
});

test('a start during a fade-out fades back in from where it is and does not play twice', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	const once = s.context.running.length;
	s.elapse(1);
	s.sound.stopMusic();
	s.elapse(0.5);
	s.context.events.length = 0;

	s.sound.startMusic();
	s.elapse(5);

	const restart = s.context.events.find((e) => e.kind === 'set');
	expect(restart?.time).toBe(1.5);
	expect(restart?.value).toBeCloseTo(0.5 - 0.5 / 3, 5);
	expect(s.context.running).toHaveLength(once);
	expect(s.context.ramps).toContainEqual({ value: 1, time: 3.5 });
});

test.each(['whistle'] as const)('%s dips the music to 40% over 0.15 s', (name) => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.context.currentTime = 10;

	s.sound.play(name);

	expect(s.context.ramps).toContainEqual({ value: 0.4, time: 10.15 });
});

test('the music rises back over 0.8 s after a tone ends', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.context.currentTime = 10;
	s.sound.play('whistle');

	s.elapse(30);

	expect(s.context.ramps).toContainEqual({ value: 1, time: 40.8 });
});

test('the music rises back after the decoded length of a file', async () => {
	const s = setup({ withFiles: true });
	s.tap();
	await settle();
	s.sound.startMusic();
	s.context.currentTime = 10;
	s.sound.play('whistle');

	s.elapse(3);

	expect(s.context.ramps).toContainEqual({ value: 1, time: 13.8 });
});

test('a second dip during a dip extends it and does not go lower', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.context.currentTime = 10;
	s.sound.play('whistle');
	s.elapse(0.2);
	s.context.events.length = 0;

	s.sound.play('whistle');
	s.elapse(0.65);
	const early = s.context.ramps.filter((r) => r.value === 1).length;
	s.elapse(0.05);

	const rises = s.context.ramps.filter((r) => r.value === 1);
	expect(s.context.ramps.filter((r) => r.value < 0.4)).toHaveLength(0);
	expect(early).toBe(0);
	expect(rises).toHaveLength(1);
	expect(rises[0]?.time).toBeCloseTo(11.68, 5);
});

test.each(['kick', 'right', 'wrong'] as const)('%s does not dip the music', (name) => {
	const s = setup();
	s.tap();
	s.sound.startMusic();

	s.sound.play(name);

	expect(s.context.ramps.some((r) => r.value === 0.4)).toBe(false);
});

test('a hidden page during a dip fades the music out and nothing rises after', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.context.currentTime = 10;
	s.sound.play('whistle');
	s.context.events.length = 0;

	s.setHidden(true);
	s.elapse(30);

	expect(s.context.ramps).toEqual([{ value: 0, time: 11.5 }]);
});

test('switching Music off during a dip lets nothing come back up', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.context.currentTime = 10;
	s.sound.play('whistle');
	s.context.events.length = 0;

	s.sound.setMusic(false);
	s.elapse(30);

	expect(s.context.ramps.some((r) => r.value === 1)).toBe(false);
});

test('the music comes back to full level when the page is hidden in a dip and shown within 1.5 s', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.context.currentTime = 10;
	s.sound.play('whistle');
	s.setHidden(true);
	s.elapse(0.5);
	s.context.events.length = 0;

	s.setHidden(false);

	expect(s.context.ramps).toContainEqual({ value: 1, time: 11.3 });
});

test('the music comes back to full level when Music is switched off in a dip and on within 1.5 s', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.context.currentTime = 10;
	s.sound.play('whistle');
	s.sound.setMusic(false);
	s.elapse(0.5);
	s.context.events.length = 0;

	s.sound.setMusic(true);

	expect(s.context.ramps).toContainEqual({ value: 1, time: 11.3 });
});
