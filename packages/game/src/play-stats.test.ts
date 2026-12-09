import { describe, expect, it } from 'vitest';
import { playStatsFromRatings, withRatingBonus } from './play-stats.ts';
import type { PlayRatings } from './play-stats.ts';
import { aCard } from './testing/cards.ts';

declare global {
	interface ImportMeta {
		glob<T>(pattern: string, options: { eager: true; import: 'default' }): Record<string, T>;
	}
}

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

// The pipeline's published file, read from the repository by Vite.
const published = import.meta.glob<{ readonly players: readonly PublishedPlayer[] }>(
	'../../../data/api/v1/players.json',
	{
		eager: true,
		import: 'default'
	}
);
const players = published['../../../data/api/v1/players.json']?.players ?? [];

const OUTFIELDER: PlayRatings = {
	kind: 'outfield',
	pace: 72,
	shooting: 75,
	passing: 85,
	dribbling: 75,
	defending: 75,
	physical: 73
};
const KEEPER: PlayRatings = {
	kind: 'goalkeeper',
	diving: 75,
	handling: 75,
	kicking: 75,
	reflexes: 85,
	speed: 75,
	positioning: 75
};

describe('playStatsFromRatings', () => {
	it('works out an outfield card by the outfield weights', () => {
		// attack 754/10 = 75, defence 751/10 = 75, control 785/10 = 78.5 rounds half up to 79.
		expect(playStatsFromRatings(OUTFIELDER)).toEqual({ attack: 75, defence: 75, control: 79 });
	});

	it('works out a goalkeeper by the goalkeeper weights', () => {
		// attack 375/5 = 75, defence 780/10 = 78, control 600/8 = 75.
		expect(playStatsFromRatings(KEEPER)).toEqual({ attack: 75, defence: 78, control: 75 });
	});
});

describe('withRatingBonus', () => {
	const card = aCard({ overall: 80, attack: 1, defence: 1, control: 1 });

	it('adds each bonus to its rating before the stats are worked out', () => {
		const result = withRatingBonus(card, OUTFIELDER, { shooting: 5 });
		// shooting 80 gives (144 + 400 + 85 + 150) / 10 = 77.9, which rounds to 78.
		expect(result.attack).toBe(78);
	});

	it('leaves overall, tier and id alone', () => {
		const result = withRatingBonus(card, OUTFIELDER, { pace: 3 });
		expect([result.overall, result.tier, result.id]).toEqual([card.overall, card.tier, card.id]);
	});

	it('gives the plain stats for an empty bonus', () => {
		const result = withRatingBonus(card, OUTFIELDER, {});
		expect([result.attack, result.defence, result.control]).toEqual([75, 75, 79]);
	});

	it('ignores a bonus for a rating the kind does not have', () => {
		const result = withRatingBonus(card, OUTFIELDER, { diving: 5, reflexes: 5 });
		expect([result.attack, result.defence, result.control]).toEqual([75, 75, 79]);
	});

	it('keeps a stat at 99 when the bonus pushes a rating past 99', () => {
		const top: PlayRatings = { ...OUTFIELDER, shooting: 99, pace: 99, passing: 99, dribbling: 99 };
		const result = withRatingBonus(card, top, { shooting: 5, pace: 5, passing: 5, dribbling: 5 });
		expect(result.attack).toBe(99);
	});

	it('does not change the card it was given', () => {
		withRatingBonus(card, OUTFIELDER, { pace: 5 });
		expect(card.attack).toBe(1);
	});
});

describe('the published players (the pipeline contract)', () => {
	it('finds the published file', () => {
		expect(players.length).toBeGreaterThan(0);
	});

	it.each(players.map((player) => [player.name, player] as const))(
		'%s gives back its published play stats',
		(_name, player) => {
			const ratings: PlayRatings =
				'goalkeeperRatings' in player
					? { kind: 'goalkeeper', ...player.goalkeeperRatings }
					: { kind: 'outfield', ...player.outfieldRatings };
			const { attack, defence, control } = player.playStats;
			expect(playStatsFromRatings(ratings)).toEqual({ attack, defence, control });
		}
	);
});
