import { createRandom } from '@soccer-cards/game';
import { expect, test } from 'vitest';
import {
	DRIBBLE,
	cameraTop,
	holdFinger,
	isDribbleOver,
	letGo,
	liftFinger,
	moveFinger,
	pressKey,
	startDribble,
	stepDribble
} from './dribbling.ts';
import type { Dribble } from './dribbling.ts';

const fresh = (seed = 1): Dribble => startDribble(createRandom(seed));
const at = (dribble: Dribble, x: number, y: number): Dribble => ({ ...dribble, x, y });
const step = (dribble: Dribble, seconds = 0.05, slow = false): Dribble =>
	stepDribble(dribble, seconds, slow);
const farFromCones = (dribble: Dribble): Dribble => ({ ...dribble, x: 20, y: 700 });

test('the same seed places the same cones and another seed places different ones', () => {
	expect(fresh(7).cones).toEqual(fresh(7).cones);
	expect(fresh(7).cones).not.toEqual(fresh(8).cones);
});

test('a round has ten cones, 60 units apart, zig-zagging round the middle', () => {
	const { cones } = fresh(3);

	expect(cones).toHaveLength(DRIBBLE.cones);
	expect(cones[0]?.y).toBe(DRIBBLE.firstY);
	expect(cones[1]?.y).toBe(DRIBBLE.firstY - DRIBBLE.gap);
	expect(cones.every((cone, n) => Math.abs(cone.x - (n % 2 ? 190 : 110)) <= 25)).toBe(true);
});

test('an arrow key runs that way and letting go stops', () => {
	const start = farFromCones(fresh());
	const running = step(pressKey(start, 'ArrowRight', true));
	const stopped = step(pressKey(running, 'ArrowRight', false));

	expect(running.x).toBeGreaterThan(start.x);
	expect(running.y).toBe(start.y);
	expect(stopped.x).toBe(running.x);
});

test('two keys run diagonally at the same speed as one', () => {
	const start = farFromCones(fresh());
	const straight = step(pressKey(start, 'ArrowRight', true));
	const diagonal = step(pressKey(pressKey(start, 'ArrowRight', true), 'ArrowUp', true));
	const straightLength = straight.x - start.x;

	expect(Math.hypot(diagonal.x - start.x, diagonal.y - start.y)).toBeCloseTo(straightLength, 6);
	expect(diagonal.y).toBeLessThan(start.y);
});

test('opposite keys cancel each other out', () => {
	const start = farFromCones(fresh());
	const both = pressKey(pressKey(start, 'ArrowLeft', true), 'ArrowRight', true);

	expect(step(both)).toMatchObject({ x: start.x, y: start.y });
});

test('a held finger runs towards it, and slides steer, and a lift stops', () => {
	const start = farFromCones(fresh());
	const held = holdFinger(start, 1, { x: 200, y: 100 });
	const running = step(held);
	const steered = step(moveFinger(running, 1, { x: 0, y: 100 }));
	const stopped = step(liftFinger(steered, 1));

	expect(running.x).toBeGreaterThan(start.x);
	expect(steered.x).toBeLessThan(running.x);
	expect(stopped).toMatchObject({ x: steered.x, y: steered.y });
});

test('a finger on the player does not move it', () => {
	const start = farFromCones(fresh());
	const held = holdFinger(start, 1, { x: start.x + 1, y: start.y - cameraTop(start) });

	expect(step(held)).toMatchObject({ x: start.x, y: start.y });
});

test('a second finger is ignored', () => {
	const start = farFromCones(fresh());
	const held = holdFinger(start, 1, { x: 200, y: 100 });
	const second = holdFinger(held, 2, { x: 0, y: 100 });

	expect(second).toBe(held);
	expect(moveFinger(held, 2, { x: 0, y: 100 })).toBe(held);
	expect(liftFinger(held, 2)).toBe(held);
});

test('a finger that leaves the pitch counts as lifted', () => {
	const held = holdFinger(farFromCones(fresh()), 1, { x: 200, y: 100 });
	const outside = moveFinger(held, 1, null);

	expect(outside.finger).toBeNull();
	expect(holdFinger(farFromCones(fresh()), 1, null).finger).toBeNull();
});

test('a hidden page or a lost focus lets go of every key and finger', () => {
	const start = farFromCones(fresh());
	const held = pressKey(holdFinger(start, 1, { x: 200, y: 100 }), 'ArrowLeft', true);
	const free = letGo(held);

	expect(step(free)).toMatchObject({ x: start.x, y: start.y });
	expect(free.finger).toBeNull();
});

test('reduced motion runs more slowly', () => {
	const start = pressKey(farFromCones(fresh()), 'ArrowRight', true);

	expect(step(start, 0.05, true).x - start.x).toBeCloseTo((step(start).x - start.x) / 2, 6);
});

test('the player stays on the pitch', () => {
	const left = step(pressKey(at(fresh(), DRIBBLE.playerRadius, 700), 'ArrowLeft', true));
	const bottom = step(pressKey(at(fresh(), 20, DRIBBLE.worldHeight), 'ArrowDown', true));

	expect(left.x).toBe(DRIBBLE.playerRadius);
	expect(bottom.y).toBe(DRIBBLE.worldHeight - DRIBBLE.playerRadius);
});

test('a cone passed untouched scores one', () => {
	const start = fresh();
	const cone = start.cones[0];
	const past = step(at(start, 20, (cone?.y ?? 0) - 40));

	expect(past.passed).toBe(1);
	expect(past.phase).toBe('run');
	expect(past.say).toBe('1 of 10.');
});

test('a cone touched ends the round and keeps the points so far', () => {
	const start = fresh();
	const [first, second] = start.cones;
	const through = step(at(start, first?.x ?? 0, (first?.y ?? 0) - 40));
	const touched = step(at(through, second?.x ?? 0, second?.y ?? 0));

	expect(touched).toMatchObject({ phase: 'over', passed: 1 });
	expect(touched.cones[1]?.isHit).toBe(true);
	expect(touched.say).toBe('You touched a cone. 1 cone passed.');
	expect(isDribbleOver(touched)).toBe(false);
	expect(isDribbleOver({ ...touched, rest: 0 })).toBe(true);
});

test('a touch on the first cone gives no points', () => {
	const start = fresh();
	const touched = step(at(start, start.cones[0]?.x ?? 0, start.cones[0]?.y ?? 0));

	expect(touched.passed).toBe(0);
	expect(touched.say).toBe('You touched a cone. 0 cones passed.');
});

test('passing the last cone ends the round with ten points', () => {
	const start = fresh();
	const last = start.cones[DRIBBLE.cones - 1];
	const done = step(at(start, 20, (last?.y ?? 0) - 40));

	expect(done).toMatchObject({ phase: 'over', passed: DRIBBLE.cones });
	expect(done.say).toBe('Ten cones. Brilliant!');
});

test('a round that is over no longer moves, and a finger cannot start it again', () => {
	const over = { ...step(at(fresh(), 20, 0)), rest: 0.5 };
	const later = step(pressKey(over, 'ArrowRight', true));

	expect(later.x).toBe(over.x);
	expect(later.rest).toBeCloseTo(0.45, 6);
	expect(holdFinger(over, 1, { x: 100, y: 100 })).toBe(over);
	expect(pressKey(over, 'ArrowRight', true)).toBe(over);
});

test('one long frame counts for no more than a twentieth of a second', () => {
	const start = pressKey(farFromCones(fresh()), 'ArrowRight', true);

	expect(step(start, 5).x).toBe(step(start, 0.05).x);
});

test('the window follows the player and stays inside the pitch', () => {
	expect(cameraTop(at(fresh(), 150, DRIBBLE.worldHeight - 60))).toBe(
		DRIBBLE.worldHeight - DRIBBLE.view
	);
	expect(cameraTop(at(fresh(), 150, 300))).toBe(150);
	expect(cameraTop(at(fresh(), 150, 20))).toBe(0);
});

test.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
	'a step of %s leaves a dribble unchanged',
	(seconds) => {
		const dribble = farFromCones(fresh(3));
		expect(step(dribble, seconds)).toEqual(dribble);
	}
);
