import { expect, test } from 'vitest';
import { photoCreditsOf } from './credit-lists.ts';

const aPhoto = (
	player: string,
	changes?: string
): Parameters<typeof photoCreditsOf>[0][number] => ({
	player,
	attribution: {
		author: 'Someone',
		licenseCode: 'CC0-1.0',
		sourceUri: `https://commons.wikimedia.org/wiki/File:${player}.jpg`,
		...(changes === undefined ? {} : { changes })
	}
});

test('sorts by player name, names an unknown player by path and keeps changes only when given', () => {
	const rows = photoCreditsOf(
		[aPhoto('players/z', 'Cropped'), aPhoto('players/a'), aPhoto('players/ghost')],
		[
			{ name: 'players/z', displayName: 'Amy First' },
			{ name: 'players/a', displayName: 'Zed Last' }
		]
	);

	expect(rows.map((row) => row.playerName)).toEqual(['Amy First', 'players/ghost', 'Zed Last']);
	expect(rows.map((row) => row.changes)).toEqual(['Cropped', undefined, undefined]);
	expect(rows.filter((row) => 'changes' in row)).toHaveLength(1);
});
