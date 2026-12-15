import { expect, test } from 'vitest';
import { planRoll } from './coin-motion.ts';

// This file runs in Node, where there is no window. It checks the plan of the roll; the
// component tests play the motion in a browser.

test('the first number shows at once with nothing to roll', () => {
	const plan = planRoll(null, 12);

	expect(plan.moves).toBe(false);
	expect(plan.digits.map((digit) => digit.char)).toEqual(['1', '2']);
});

test('the same number rolls nothing', () => {
	expect(planRoll(12, 12).moves).toBe(false);
});

test('winning coins rolls up and celebrates', () => {
	const plan = planRoll(12, 17);

	expect(plan).toMatchObject({ moves: true, direction: 1, celebrate: true });
});

test('spending coins rolls down and never celebrates', () => {
	const plan = planRoll(17, 12);

	expect(plan).toMatchObject({ moves: true, direction: -1, celebrate: false });
});

test('only the digits that changed roll, the last one first', () => {
	const plan = planRoll(19, 21);

	expect(plan.digits).toEqual([
		{ char: '2', old: '1', delay: 0.05 },
		{ char: '1', old: '9', delay: 0 }
	]);
});

test('a digit that stays the same does not roll', () => {
	const plan = planRoll(10, 11);

	expect(plan.digits[0]).toEqual({ char: '1', old: undefined, delay: 0.05 });
});

test('a new leading digit rolls in with no old digit to send away', () => {
	const plan = planRoll(99, 100);

	expect(plan.digits[0]).toEqual({ char: '1', old: '', delay: 0.1 });
});

test('five digits all keep a place', () => {
	const plan = planRoll(9999, 10000);

	expect(plan.digits.map((digit) => digit.char).join('')).toBe('10000');
});
