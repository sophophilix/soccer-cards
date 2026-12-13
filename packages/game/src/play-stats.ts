import type { Card } from './cards.ts';
import type { RatingName } from './state.ts';

const MIN_STAT = 1;
const MAX_STAT = 99;

const OUTFIELD_NAMES = [
	'pace',
	'shooting',
	'passing',
	'dribbling',
	'defending',
	'physical'
] as const;
const GOALKEEPER_NAMES = [
	'diving',
	'handling',
	'kicking',
	'reflexes',
	'speed',
	'positioning'
] as const;

type Weights = readonly [number, number, number, number, number, number];
interface StatWeights {
	readonly attack: Weights;
	readonly defence: Weights;
	readonly control: Weights;
}

// Copied from OUTFIELD_STAT_WEIGHTS in data/pipeline/src/soccer_cards_data/ratings.py.
const OUTFIELD_WEIGHTS: StatWeights = {
	attack: [2, 5, 1, 2, 0, 0],
	defence: [1, 0, 1, 0, 5, 3],
	control: [1, 0, 4, 4, 0, 1]
};

// Copied from GOALKEEPER_STAT_WEIGHTS in data/pipeline/src/soccer_cards_data/ratings.py.
const GOALKEEPER_WEIGHTS: StatWeights = {
	attack: [0, 0, 4, 0, 1, 0],
	defence: [3, 2, 0, 3, 0, 2],
	control: [0, 3, 3, 0, 1, 1]
};

/** The six ratings of an outfield card or of a goalkeeper. */
export type PlayRatings =
	| ({ readonly kind: 'outfield' } & Readonly<Record<(typeof OUTFIELD_NAMES)[number], number>>)
	| ({ readonly kind: 'goalkeeper' } & Readonly<Record<(typeof GOALKEEPER_NAMES)[number], number>>);

/** The three stats a match plays with. */
export interface PlayStats {
	readonly attack: number;
	readonly defence: number;
	readonly control: number;
}

/** The ratings in the order the weights use. */
function ratingValues(ratings: PlayRatings): readonly number[] {
	return ratings.kind === 'outfield'
		? OUTFIELD_NAMES.map((name) => ratings[name])
		: GOALKEEPER_NAMES.map((name) => ratings[name]);
}

/** The weighted mean of the values, rounded half up in whole numbers, as `_weighted` in ratings.py. */
function weighted(values: readonly number[], weights: Weights): number {
	const total = weights.reduce((sum, weight) => sum + weight, 0);
	const sum = weights.reduce((acc, weight, index) => acc + weight * (values[index] ?? 0), 0);
	const rounded = Math.floor((2 * sum + total) / (2 * total));
	return Math.max(MIN_STAT, Math.min(MAX_STAT, rounded));
}

function statsFromValues(kind: PlayRatings['kind'], values: readonly number[]): PlayStats {
	const weights = kind === 'outfield' ? OUTFIELD_WEIGHTS : GOALKEEPER_WEIGHTS;
	return {
		attack: weighted(values, weights.attack),
		defence: weighted(values, weights.defence),
		control: weighted(values, weights.control)
	};
}

/** Works out attack, defence and control from the six ratings, by the pipeline's formula. */
export function playStatsFromRatings(ratings: PlayRatings): PlayStats {
	return statsFromValues(ratings.kind, ratingValues(ratings));
}

/** A copy of the card whose play stats come from each rating plus its bonus. */
export function withRatingBonus(
	card: Card,
	ratings: PlayRatings,
	bonus: Readonly<Partial<Record<RatingName, number>>>
): Card {
	const names: readonly RatingName[] =
		ratings.kind === 'outfield' ? OUTFIELD_NAMES : GOALKEEPER_NAMES;
	const values = ratingValues(ratings).map((value, index) => {
		const name = names[index];
		return value + (name === undefined ? 0 : (bonus[name] ?? 0));
	});
	return { ...card, ...statsFromValues(ratings.kind, values) };
}
