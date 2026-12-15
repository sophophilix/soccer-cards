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
	buzz(BUZZ.goal, { buzz: true });
	expect(vibrate).toHaveBeenCalledExactlyOnceWith([...BUZZ.goal]);
});

test.each([
	['Buzz off', false, false],
	['reduced motion', true, true]
])('does nothing with %s', (_name, isOn, reduce) => {
	aBrowser({ reduce });
	buzz(BUZZ.goal, { buzz: isOn });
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
		buzz(BUZZ.tear, { buzz: true });
	}).not.toThrow();
});

test('Sounds off does not stop the buzz', () => {
	aBrowser();
	buzz(BUZZ.goal, { sounds: false, buzz: true } as { buzz: boolean });
	expect(vibrate).toHaveBeenCalledOnce();
});

test.each(Object.entries(BUZZ))('the %s buzz is 200ms or less in all', (_name, pattern) => {
	expect(pattern.reduce((total, each) => total + each, 0)).toBeLessThanOrEqual(200);
});
