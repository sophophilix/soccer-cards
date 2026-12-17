import { expect, test } from 'vitest';
import { motionSeconds, planRoll } from './coin-motion.ts';

// Runs in Node, so it checks the plan only. The component tests play the motion.

test('the first number and an unchanged number roll nothing', () => {
	expect(planRoll(null, 12).moves).toBe(false);
	expect(planRoll(12, 12).moves).toBe(false);
});

test('winning coins rolls up and celebrates, and spending rolls down and never does', () => {
	expect(planRoll(12, 17)).toMatchObject({ moves: true, direction: 1, celebrate: true });
	expect(planRoll(17, 12)).toMatchObject({ moves: true, direction: -1, celebrate: false });
});

test('only the digits that changed roll, the last one first', () => {
	expect(planRoll(19, 21).digits).toEqual([
		{ char: '2', old: '1', delay: 0.05 },
		{ char: '1', old: '9', delay: 0 }
	]);
	expect(planRoll(10, 11).digits[0]).toEqual({ char: '1', old: undefined, delay: 0 });
});

test('a win moves until its sparks end, and no change moves nothing', () => {
	expect(motionSeconds(planRoll(12, 17))).toBe(0.65);
	expect(motionSeconds(planRoll(12, 12))).toBe(0);
});

test('a spend moves only as long as its changed digit rolls', () => {
	expect(motionSeconds(planRoll(17, 12))).toBe(0.32);
});

test('a new leading digit rolls in with no old digit to send away', () => {
	expect(planRoll(9999, 10000).digits[0]).toEqual({ char: '1', old: '', delay: 0.2 });
});
