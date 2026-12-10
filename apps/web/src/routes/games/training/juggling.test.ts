import { expect, test } from 'vitest';
import { isJuggleOver, JUGGLE, startJuggle, stepJuggle, tapBall } from './juggling.ts';
import type { Juggle } from './juggling.ts';

const falling = (y: number, keeps = 0): Juggle => ({
	...startJuggle(),
	phase: 'fall',
	y,
	keeps
});

test('starts with the ball waiting at the top and no keeps', () => {
	const start = startJuggle();

	expect(start).toMatchObject({ phase: 'wait', keeps: 0, y: JUGGLE.top });
	expect(isJuggleOver(start)).toBe(false);
});

test('a tap inside the band keeps the ball up for one point', () => {
	const kept = tapBall(falling(JUGGLE.hitFrom));

	expect(kept).toMatchObject({ phase: 'rise', keeps: 1, y: JUGGLE.hitFrom });
	expect(tapBall(falling(JUGGLE.hitTo)).keeps).toBe(1);
});

test('a tap before the band drops the ball and keeps the points so far', () => {
	const dropped = tapBall(falling(JUGGLE.hitFrom - 1, 3));

	expect(dropped).toMatchObject({ phase: 'drop', keeps: 3 });
	expect(dropped.say).toBe('Too early. The ball dropped. 3 keeps.');
});

test('a ball that passes the band drops by itself', () => {
	const late = stepJuggle(falling(JUGGLE.hitTo), 0.05, false);

	expect(late.phase).toBe('drop');
	expect(late.say).toBe('Too late. The ball dropped. 0 keeps.');
});

test('the tenth keep ends the round after a short pause', () => {
	const tenth = tapBall(falling(150, JUGGLE.max - 1));

	expect(tenth).toMatchObject({ phase: 'done', keeps: 10 });
	expect(tenth.say).toBe('Ten keeps. Brilliant!');
	expect(isJuggleOver(tenth)).toBe(false);
	expect(isJuggleOver(stepJuggle(tenth, 0.05, false))).toBe(false);
	expect(isJuggleOver({ ...tenth, rest: 0 })).toBe(true);
});

test('a second tap in the same fall finds the ball rising and does nothing', () => {
	const kept = tapBall(falling(150));

	expect(tapBall(kept)).toBe(kept);
});

test('a tap while waiting or after a drop does nothing', () => {
	const waiting = startJuggle();
	const dropped = tapBall(falling(50));

	expect(tapBall(waiting)).toBe(waiting);
	expect(tapBall(dropped)).toBe(dropped);
});

test('the ball starts to fall once the wait is over', () => {
	const waited = stepJuggle(startJuggle(), 0.05, false);
	const fell = stepJuggle({ ...waited, rest: 0.01 }, 0.05, false);

	expect(waited.phase).toBe('wait');
	expect(fell.phase).toBe('fall');
});

test('a risen ball falls again from the top', () => {
	const risen = stepJuggle({ ...tapBall(falling(150)), t: 10 }, 0.05, false);

	expect(risen).toMatchObject({ phase: 'fall', y: JUGGLE.top });
});

test('a dropped ball lands on the floor and the round ends after its pause', () => {
	const dropped = { ...tapBall(falling(50)), y: JUGGLE.floor - 0.1 };
	const landed = stepJuggle(dropped, 0.05, false);

	expect(landed.y).toBe(JUGGLE.floor);
	expect(isJuggleOver(landed)).toBe(false);
	expect(isJuggleOver({ ...landed, rest: 0 })).toBe(true);
});

test('with reduced motion the ball falls more slowly', () => {
	const normal = stepJuggle(falling(50), 0.05, false);
	const slow = stepJuggle(falling(50), 0.05, true);

	expect(slow.y - 50).toBeLessThan(normal.y - 50);
	expect(slow.y).toBeGreaterThan(50);
});

test('a long gap between frames counts as no more than 0.05 seconds', () => {
	expect(stepJuggle(falling(50), 5, false).y).toBe(stepJuggle(falling(50), 0.05, false).y);
});
