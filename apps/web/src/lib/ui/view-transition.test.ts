import { expect, test } from 'vitest';
import { slideDirection } from './view-transition.ts';

const TABS = ['/packs', '/match', '/games', '/cards', '/guide'] as const;

test.each(
	TABS.flatMap((from, fromIndex) =>
		TABS.map((to, toIndex) => ({
			from,
			to,
			expected: toIndex > fromIndex ? 'forward' : toIndex < fromIndex ? 'back' : 'none'
		}))
	)
)('goes $expected from $from to $to', ({ from, to, expected }) => {
	expect(slideDirection(from, to)).toBe(expected);
});

test('counts a path inside a tab as its tab', () => {
	expect(slideDirection('/games/training', '/cards')).toBe('forward');
	expect(slideDirection('/guide', '/games/training')).toBe('back');
});

test('does not slide between two pages of one tab', () => {
	expect(slideDirection('/games', '/games/training')).toBe('none');
});

test('counts the start page as Packs and ignores a trailing slash', () => {
	expect(slideDirection('/', '/match/')).toBe('forward');
	expect(slideDirection('/match/', '/')).toBe('back');
});

test('does not slide to or from a path outside the tabs', () => {
	expect(slideDirection('/packs', '/credits')).toBe('none');
	expect(slideDirection('/credits', '/guide')).toBe('none');
	expect(slideDirection('/packsy', '/guide')).toBe('none');
});
