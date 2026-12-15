import { expect, test } from 'vitest';
import { planRoll } from './coin-motion.ts';

// This file runs in Node, where there is no window. It checks the plan of the roll; the
// component tests play the motion in a browser.

test('the first number and an unchanged number roll nothing', () => {
	expect(planRoll(null, 12).moves).toBe(false);
	expect(planRoll(12, 12).moves).toBe(false);
});

test('winning coins rolls up and celebrates', () => {
	expect(planRoll(12, 17)).toMatchObject({ moves: true, direction: 1, celebrate: true });
});

test('spending coins rolls down and never celebrates', () => {
	expect(planRoll(17, 12)).toMatchObject({ moves: true, direction: -1, celebrate: false });
});

test('only the digits that changed roll, the last one first', () => {
	expect(planRoll(19, 21).digits).toEqual([
		{ char: '2', old: '1', delay: 0.05 },
		{ char: '1', old: '9', delay: 0 }
	]);
	expect(planRoll(10, 11).digits[0]).toEqual({ char: '1', old: undefined, delay: 0 });
});

test('a new leading digit rolls in with no old digit to send away', () => {
	expect(planRoll(9999, 10000).digits[0]).toEqual({ char: '1', old: '', delay: 0.2 });
});
