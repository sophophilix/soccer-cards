import { expect, test } from 'vitest';
import { creditsOf } from './sound-credits.ts';

const aSound = (role: string): Parameters<typeof creditsOf>[0][number] => ({
	role,
	attribution: {
		author: 'someone',
		licenseCode: 'CC0-1.0',
		sourceUri: `https://example.test/${role}`
	}
});

test('leaves the dropped goal cheer out of the credits and keeps the other sounds', () => {
	const credits = creditsOf([aSound('crowd'), aSound('goal-roar'), aSound('whistle')]);

	expect(credits.map((credit) => credit.role)).toEqual(['crowd', 'whistle']);
});

test('keeps the changes note of a sound that has one', () => {
	const sound = {
		...aSound('crowd'),
		attribution: { ...aSound('crowd').attribution, changes: 'Cut' }
	};

	expect(creditsOf([sound])[0]?.changes).toBe('Cut');
});
