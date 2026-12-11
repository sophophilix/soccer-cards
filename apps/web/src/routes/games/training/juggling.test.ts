import { expect, test } from 'vitest';
import { isJuggleOver, JUGGLE, startJuggle, stepJuggle, tapBall } from './juggling.ts';
import type { Juggle } from './juggling.ts';

const falling = (y: number, keeps = 0): Juggle => ({
	...startJuggle(),
	phase: 'fall',
	y,
	keeps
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

test('a ball that passes the band drops by itself, and a dropped ball lands and ends the round', () => {
	const late = stepJuggle(falling(JUGGLE.hitTo), 0.05, false);
	const landed = stepJuggle({ ...late, y: JUGGLE.floor - 0.1 }, 0.05, false);

	expect(late.say).toBe('Too late. The ball dropped. 0 keeps.');
	expect(landed.y).toBe(JUGGLE.floor);
	expect(isJuggleOver(landed)).toBe(false);
	expect(isJuggleOver({ ...landed, rest: 0 })).toBe(true);
});

test('the tenth keep ends the round after a short pause', () => {
	const tenth = tapBall(falling(150, JUGGLE.max - 1));

	expect(tenth).toMatchObject({ phase: 'done', keeps: 10 });
	expect(tenth.say).toBe('Ten keeps. Brilliant!');
	expect(isJuggleOver(tenth)).toBe(false);
	expect(isJuggleOver(stepJuggle(tenth, 0.05, false))).toBe(false);
	expect(isJuggleOver({ ...tenth, rest: 0 })).toBe(true);
});

test('a tap while rising, waiting or after a drop does nothing', () => {
	const rising = tapBall(falling(150));
	const dropped = tapBall(falling(50));

	expect(tapBall(rising)).toBe(rising);
	expect(tapBall(startJuggle())).toMatchObject({ phase: 'wait' });
	expect(tapBall(dropped)).toBe(dropped);
});

test('the ball falls after its wait and again after a rise', () => {
	const fell = stepJuggle({ ...startJuggle(), rest: 0.01 }, 0.05, false);
	const risen = stepJuggle({ ...tapBall(falling(150)), t: 10 }, 0.05, false);

	expect(fell.phase).toBe('fall');
	expect(risen).toMatchObject({ phase: 'fall', y: JUGGLE.top });
});

test('with reduced motion the ball falls more slowly', () => {
	const normal = stepJuggle(falling(50), 0.05, false);
	const slow = stepJuggle(falling(50), 0.05, true);

	expect(slow.y - 50).toBeLessThan(normal.y - 50);
	expect(slow.y).toBeGreaterThan(50);
});

test.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
	'a step of %s leaves a juggle unchanged',
	(seconds) => {
		const rising = { ...tapBall(falling(150)), t: 0.1 };
		expect(stepJuggle(rising, seconds, false)).toEqual(stepJuggle(rising, 0, false));
		expect(stepJuggle(falling(50), seconds, false)).toEqual(falling(50));
	}
);
