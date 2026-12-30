import { expect, test } from 'vitest';
import { slideDirection } from './view-transition.ts';

const TABS = ['/packs', '/cards', '/games', '/me', '/guide'] as const;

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

test('puts Me between Play and Guide', () => {
	expect(slideDirection('/games', '/me')).toBe('forward');
	expect(slideDirection('/me', '/guide')).toBe('forward');
	expect(slideDirection('/me', '/games')).toBe('back');
});

test('counts a path inside a tab as its tab', () => {
	expect(slideDirection('/games/training', '/guide')).toBe('forward');
	expect(slideDirection('/guide', '/games/training')).toBe('back');
});

test('does not slide between two pages of one tab', () => {
	expect(slideDirection('/games', '/games/training')).toBe('none');
});

test('counts the start page as Packs and ignores a trailing slash', () => {
	expect(slideDirection('/', '/games/')).toBe('forward');
	expect(slideDirection('/games/', '/')).toBe('back');
});

test('does not slide to or from a path outside the tabs', () => {
	expect(slideDirection('/packs', '/credits')).toBe('none');
	expect(slideDirection('/credits', '/guide')).toBe('none');
	expect(slideDirection('/packsy', '/guide')).toBe('none');
});

test('counts Match as part of Play', () => {
	expect(slideDirection('/match', '/games')).toBe('none');
	expect(slideDirection('/match', '/cards')).toBe('back');
	expect(slideDirection('/guide', '/match/')).toBe('back');
	expect(slideDirection('/match', '/guide')).toBe('forward');
});
