import { afterEach, expect, test, vi } from 'vitest';
import { BUZZ, buzz } from './haptics.ts';

const sounds = { sounds: true };

function aVibrate(result = true) {
	const vibrate = vi.fn<(pattern: number[]) => boolean>(() => result);
	vi.stubGlobal('navigator', { vibrate });
	return vibrate;
}

function askForReducedMotion(reduce: boolean): void {
	vi.stubGlobal('window', { matchMedia: () => ({ matches: reduce }) });
}

afterEach(() => {
	vi.unstubAllGlobals();
});

test('buzzes the pattern it is given', () => {
	askForReducedMotion(false);
	const vibrate = aVibrate();

	buzz(BUZZ.goal, sounds);

	expect(vibrate).toHaveBeenCalledExactlyOnceWith([...BUZZ.goal]);
});

test('does nothing where the browser cannot vibrate', () => {
	askForReducedMotion(false);
	vi.stubGlobal('navigator', {});

	expect(() => {
		buzz(BUZZ.goal, sounds);
	}).not.toThrow();
});

test('does nothing with Sounds off', () => {
	askForReducedMotion(false);
	const vibrate = aVibrate();

	buzz(BUZZ.goal, { sounds: false });

	expect(vibrate).not.toHaveBeenCalled();
});

test('does nothing with reduced motion', () => {
	askForReducedMotion(true);
	const vibrate = aVibrate();

	buzz(BUZZ.goal, sounds);

	expect(vibrate).not.toHaveBeenCalled();
});

test('ignores a browser that throws', () => {
	askForReducedMotion(false);
	vi.stubGlobal('navigator', {
		vibrate: () => {
			throw new Error('blocked');
		}
	});

	expect(() => {
		buzz(BUZZ.tear, sounds);
	}).not.toThrow();
});

test('ignores a browser that refuses', () => {
	askForReducedMotion(false);
	const vibrate = aVibrate(false);

	expect(() => {
		buzz(BUZZ.win, sounds);
	}).not.toThrow();
	expect(vibrate).toHaveBeenCalledOnce();
});

test.each(Object.entries(BUZZ))('the %s buzz is 200ms or less in all', (_name, pattern) => {
	expect(pattern.reduce((total, each) => total + each, 0)).toBeLessThanOrEqual(200);
});

test('the named buzzes are tear, bigCard, goal and win', () => {
	expect(Object.keys(BUZZ)).toEqual(['tear', 'bigCard', 'goal', 'win']);
});
