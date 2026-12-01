import { expect, test } from 'vitest';
import { photoCreditsOf, voiceCreditOf } from './credit-lists.ts';

type Listed = Parameters<typeof photoCreditsOf>[0][number];

const aPhoto = (player: string, changes?: string): Listed => ({
	player,
	attribution: {
		author: 'Someone',
		licenseCode: 'CC0-1.0',
		sourceUri: `https://commons.wikimedia.org/wiki/File:${player}.jpg`,
		...(changes === undefined ? {} : { changes })
	}
});

test('sorts photo credits by player name', () => {
	const rows = photoCreditsOf(
		[aPhoto('players/b'), aPhoto('players/a')],
		[
			{ name: 'players/a', displayName: 'Zed Last' },
			{ name: 'players/b', displayName: 'Amy First' }
		]
	);

	expect(rows.map((row) => row.playerName)).toEqual(['Amy First', 'Zed Last']);
});

test('falls back to the player path when the player is unknown', () => {
	const rows = photoCreditsOf([aPhoto('players/ghost')], []);

	expect(rows[0]?.playerName).toBe('players/ghost');
});

test('keeps changes only when the photo has them', () => {
	const rows = photoCreditsOf([aPhoto('players/a', 'Cropped'), aPhoto('players/b')], []);

	expect(rows[0]?.changes).toBe('Cropped');
	expect(rows[1] !== undefined && 'changes' in rows[1]).toBe(false);
});

test('gives no voice credit when the commentary has none', () => {
	expect(voiceCreditOf(undefined)).toBeUndefined();
});

test('passes a published voice credit through', () => {
	const credit = { voices: 'v', programs: [] };

	expect(voiceCreditOf(credit)).toEqual(credit);
});
