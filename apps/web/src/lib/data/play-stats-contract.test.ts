import { readFile } from 'node:fs/promises';
import { playStatsFromRatings, RATING_NAMES } from '@soccer-cards/game';
import type { PlayRatings } from '@soccer-cards/game';
import { describe, expect, it } from 'vitest';

interface PublishedStats {
	readonly attack: number;
	readonly defence: number;
	readonly control: number;
}
type PublishedPlayer =
	| {
			readonly name: string;
			readonly playStats: PublishedStats;
			readonly outfieldRatings: Omit<Extract<PlayRatings, { kind: 'outfield' }>, 'kind'>;
	  }
	| {
			readonly name: string;
			readonly playStats: PublishedStats;
			readonly goalkeeperRatings: Omit<Extract<PlayRatings, { kind: 'goalkeeper' }>, 'kind'>;
	  };

const REPOSITORY = new URL('../../../../../', import.meta.url);

async function readJson(path: string): Promise<unknown> {
	return JSON.parse(await readFile(new URL(path, REPOSITORY), 'utf8')) as unknown;
}

describe('the published players (the pipeline contract)', () => {
	it('gives back every published attack, defence and control', async () => {
		const { players } = (await readJson('data/api/v1/players.json')) as {
			players: readonly PublishedPlayer[];
		};
		const wrong = players.filter((player) => {
			const ratings: PlayRatings =
				'goalkeeperRatings' in player
					? { kind: 'goalkeeper', ...player.goalkeeperRatings }
					: { kind: 'outfield', ...player.outfieldRatings };
			const { attack, defence, control } = player.playStats;
			const worked = playStatsFromRatings(ratings);
			return worked.attack !== attack || worked.defence !== defence || worked.control !== control;
		});
		expect(players.length).toBeGreaterThan(0);
		expect(wrong.map((player) => player.name)).toEqual([]);
	});
});

describe('RATING_NAMES', () => {
	it('is the schema outfield rating keys then its goalkeeper rating keys', async () => {
		const schema = (await readJson('packages/schema/schemas/v1/player.schema.json')) as {
			$defs: Record<'outfieldRatings' | 'goalkeeperRatings', { properties: object }>;
		};
		const keys = [
			...Object.keys(schema.$defs.outfieldRatings.properties),
			...Object.keys(schema.$defs.goalkeeperRatings.properties)
		];
		expect([...RATING_NAMES]).toEqual(keys);
	});
});
