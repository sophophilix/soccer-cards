import {
	TRAINING_POINTS_PER_COIN,
	TRAINING_POINTS_PER_LEVEL,
	TRAINING_SESSIONS
} from '@soccer-cards/game';
import type { Card, RatingName, TrainingSession } from '@soccer-cards/game';
import type { CardRatings } from '../../../lib/cards/card-back.ts';
import { plural } from '../transfer-trail/trail-words.ts';

const FULL_BAR_PERCENT = 100;

/** A bar of 0 to 9 points as a percent. */
export function barPercent(points: number): number {
	return (points * FULL_BAR_PERCENT) / TRAINING_POINTS_PER_LEVEL;
}

const labelOf = (name: RatingName): string => `${name.charAt(0).toUpperCase()}${name.slice(1)}`;

/** The ratings a session trains on this card. */
export function trainedBy(card: Card, sessionId: string): readonly RatingName[] {
	const session = TRAINING_SESSIONS.find((each) => each.id === sessionId);
	if (session === undefined) return [];
	return card.position === 'GK' ? session.goalkeeper : session.outfield;
}

const numberOf = (found: unknown): number | undefined =>
	typeof found === 'number' ? found : undefined;

/** A rating a session trains on this card, with its bonus (0 when there is none). */
export interface RatingPart {
	readonly label: string;
	readonly value: number | undefined;
	readonly bonus: number;
}

/** The ratings a session trains on this card, such as Pace 80 with a bonus of 1. */
export function ratingParts(
	card: Card,
	session: TrainingSession,
	ratings: CardRatings | undefined,
	bonus: Readonly<Partial<Record<RatingName, number>>> = {}
): readonly RatingPart[] {
	return (card.position === 'GK' ? session.goalkeeper : session.outfield).map((name) => ({
		label: labelOf(name),
		value: numberOf(Object.entries(ratings ?? {}).find(([key]) => key === name)?.[1]),
		bonus: bonus[name] ?? 0
	}));
}

/** The last word of a name, for "Back to <name>". */
export function lastName(displayName: string): string {
	return displayName.split(' ').at(-1) ?? displayName;
}

/** The heading of a finished round: "1 point!". */
export function pointsHeading(points: number): string {
	return `${plural(points, 'point')}!`;
}

/** What the round did to the bar, in a sentence. `bonuses` are the ratings it trains, with their new bonus. */
export function outcomeText(options: {
	readonly name: string;
	readonly levelUp: boolean;
	readonly fullyTrained: boolean;
	readonly ratings: readonly RatingName[];
	readonly bonus: Readonly<Partial<Record<RatingName, number>>>;
	readonly percent: number;
}): string {
	const { name, levelUp, fullyTrained, ratings, bonus, percent } = options;
	if (fullyTrained) {
		return `${name} is fully trained at ${ratings.join(' and ')}.`;
	}
	if (levelUp) {
		const now = ratings.map((each) => `${labelOf(each)} +${String(bonus[each] ?? 0)}`);
		return `${name} went up a level! Now ${now.join(', ')}.`;
	}
	return `The bar is at ${String(percent)}%.`;
}

/** The coins line of a finished round. */
export function coinsText(coins: number): string {
	return coins > 0
		? `You earned ${plural(coins, 'coin')}.`
		: `Keep going. Every ${String(TRAINING_POINTS_PER_COIN)} points earns a coin.`;
}
