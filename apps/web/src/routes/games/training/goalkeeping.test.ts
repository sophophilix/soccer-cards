import { expect, test } from 'vitest';
import {
	diveKeeper,
	DIVE_DIRECTIONS,
	isKeepOver,
	keyDirection,
	startKeep,
	stepKeep,
	swipeDirection
} from './goalkeeping.ts';
import type { DiveDirection, Keep } from './goalkeeping.ts';

/** A shot in the air to `zone`, a moment from the goal. */
const flying = (zone: DiveDirection, dive: DiveDirection | null = null): Keep => ({
	...startKeep(),
	phase: 'fly',
	zone,
	flight: 1.5,
	t: 1.49,
	dive
});

const rolls = (...values: number[]) => {
	let i = 0;
	return (): number => values[i++ % values.length] ?? 0;
};

test('each dive direction saves only the shot that goes that way', () => {
	for (const zone of DIVE_DIRECTIONS) {
		for (const dir of DIVE_DIRECTIONS) {
			const after = stepKeep(diveKeeper(flying(zone), dir), 0.05, false, rolls(0));

			expect(after.saves).toBe(dir === zone ? 1 : 0);
			expect(after.shots).toBe(1);
			expect(after.phase).toBe('result');
		}
	}
});

test('a late dive, after the ball has arrived, does not save', () => {
	const after = stepKeep(flying('left'), 0.05, false, rolls(0));
	const late = diveKeeper(after, 'left');

	expect(after.say).toBe('Goal. Swipe to dive next time. Shot 2 of 8.');
	expect(late).toBe(after);
	expect(late.saves).toBe(0);
});

test('a wrong way dive says to watch the ball', () => {
	const after = stepKeep(diveKeeper(flying('left'), 'right'), 0.05, false, rolls(0));

	expect(after.say).toBe('Goal. Watch the ball, then dive its way. Shot 2 of 8.');
});

test('a dive before the shot is struck counts, and the shot may go the other way', () => {
	const early = diveKeeper(startKeep(), 'up');
	const struck = stepKeep({ ...early, rest: 0.01 }, 0.05, false, rolls(0.3, 0.5));

	expect(early.dive).toBe('up');
	expect(struck.phase).toBe('fly');
	expect(struck.zone).toBe('right');
	expect(struck.dive).toBe('up');
});

test('only the first dive of a shot counts', () => {
	const first = diveKeeper(flying('left'), 'left');

	expect(diveKeeper(first, 'right')).toBe(first);
});

test('the shot is struck after a short wait, to a zone the generator picks', () => {
	const waiting = { ...startKeep(), rest: 0.01 };

	expect(stepKeep(waiting, 0.05, false, rolls(0, 0.5)).zone).toBe('left');
	expect(stepKeep(waiting, 0.05, false, rolls(0.99, 0.5)).zone).toBe('down');
	expect(stepKeep(waiting, 0.05, false, rolls(0.3, 0.5))).toMatchObject({
		phase: 'fly',
		flight: 1.5,
		t: 0
	});
});

test('with reduced motion the flight and the pauses are slower', () => {
	const quick = stepKeep({ ...startKeep(), rest: 0.01 }, 0.05, false, rolls(0, 0.5));
	const slow = stepKeep({ ...startKeep(), rest: 0.01 }, 0.05, true, rolls(0, 0.5));
	const landedQuick = stepKeep(flying('left'), 0.05, false, rolls(0));
	const landedSlow = stepKeep(flying('left'), 0.05, true, rolls(0));

	expect(slow.flight).toBeGreaterThan(quick.flight);
	expect(slow.flight).toBeCloseTo(3.3);
	expect(landedQuick.rest).toBeCloseTo(1);
	expect(landedSlow.rest).toBeCloseTo(2.2);
});

test('a step longer than 0.05 seconds counts as 0.05', () => {
	const start = { ...startKeep(), rest: 1 };

	expect(stepKeep(start, 10, false, rolls(0)).rest).toBeCloseTo(0.95);
});

test('the next shot starts after the result pause with a fresh dive', () => {
	const result = stepKeep(diveKeeper(flying('left'), 'left'), 0.05, false, rolls(0));
	const next = stepKeep({ ...result, rest: 0 }, 0.05, false, rolls(0));

	expect(next).toMatchObject({ phase: 'wait', dive: null, zone: null, shots: 1, saves: 1 });
	expect(next.rest).toBeGreaterThanOrEqual(0.8 - 0.05);
	expect(next.rest).toBeLessThanOrEqual(1.4);
});

test('the eighth shot ends the round after its pause, with the saves as points', () => {
	const last = { ...flying('left', 'left'), shots: 7, saves: 5 };
	const result = stepKeep(last, 0.05, false, rolls(0));

	expect(result).toMatchObject({ shots: 8, saves: 6 });
	expect(isKeepOver(result)).toBe(false);
	expect(isKeepOver({ ...result, rest: 0 })).toBe(true);
	expect(stepKeep({ ...result, rest: 0 }, 0.05, false, rolls(0)).phase).toBe('result');
});

test('a round with no dives scores nothing after eight shots', () => {
	let keep = startKeep();
	for (let i = 0; i < 2000 && !isKeepOver(keep); i++)
		keep = stepKeep(keep, 0.05, false, rolls(0.3));

	expect(keep).toMatchObject({ shots: 8, saves: 0 });
});

test('a swipe dives the way of its larger part', () => {
	expect(swipeDirection(-40, 5)).toBe('left');
	expect(swipeDirection(40, -5)).toBe('right');
	expect(swipeDirection(5, -40)).toBe('up');
	expect(swipeDirection(-5, 40)).toBe('down');
	expect(swipeDirection(30, -29)).toBe('right');
	expect(swipeDirection(-29, 30)).toBe('down');
});

test('a tap or a short movement does not dive', () => {
	expect(swipeDirection(0, 0)).toBeNull();
	expect(swipeDirection(10, 10)).toBeNull();
	expect(swipeDirection(23, 0)).toBeNull();
	expect(swipeDirection(24, 0)).toBe('right');
});

test('the arrow keys dive and other keys do not', () => {
	expect(keyDirection('ArrowLeft')).toBe('left');
	expect(keyDirection('ArrowRight')).toBe('right');
	expect(keyDirection('ArrowUp')).toBe('up');
	expect(keyDirection('ArrowDown')).toBe('down');
	expect(keyDirection(' ')).toBeNull();
	expect(keyDirection('a')).toBeNull();
});
