import { afterEach, expect, test, vi } from 'vitest';
import { BUZZ, buzz } from './haptics.ts';

const vibrate = vi.fn<(pattern: number[]) => boolean>();

function aBrowser(options: { reduce?: boolean; navigator?: object } = {}): void {
	vi.stubGlobal('navigator', options.navigator ?? { vibrate });
	vi.stubGlobal('window', { matchMedia: () => ({ matches: options.reduce === true }) });
}

afterEach(() => {
	vi.unstubAllGlobals();
	vibrate.mockReset();
});

test('buzzes the pattern it is given', () => {
	aBrowser();
	buzz(BUZZ.goal, { sounds: true });
	expect(vibrate).toHaveBeenCalledExactlyOnceWith([...BUZZ.goal]);
});

test('does nothing with Sounds off', () => {
	aBrowser();
	buzz(BUZZ.goal, { sounds: false });
	expect(vibrate).not.toHaveBeenCalled();
});

test('does nothing with reduced motion', () => {
	aBrowser({ reduce: true });
	buzz(BUZZ.goal, { sounds: true });
	expect(vibrate).not.toHaveBeenCalled();
});

function throwing(): boolean {
	throw new Error('blocked');
}

test.each([
	['has no vibrate', {}],
	['throws', { vibrate: throwing }]
])('does nothing, and does not throw, when the browser %s', (_name, navigator) => {
	aBrowser({ navigator });
	expect(() => {
		buzz(BUZZ.tear, { sounds: true });
	}).not.toThrow();
});

test.each(Object.entries(BUZZ))('the %s buzz is 200ms or less in all', (_name, pattern) => {
	expect(pattern.reduce((total, each) => total + each, 0)).toBeLessThanOrEqual(200);
});
