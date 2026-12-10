import type { Card, RatingName } from '@soccer-cards/game';
import { TRAINING_SESSIONS } from '@soccer-cards/game';
import type { CardRatings } from '../../../lib/cards/card-back.ts';

const BAR_STEP_PERCENT = 10;

/** A bar of 0 to 9 points as a percent. */
export function barPercent(points: number): number {
	return points * BAR_STEP_PERCENT;
}

/** The rating's name as a child reads it, such as "Pace". */
export function ratingLabel(name: RatingName): string {
	return `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

/** The ratings a session trains on this card. */
export function trainedRatings(card: Card, sessionId: string): readonly RatingName[] {
	const session = TRAINING_SESSIONS.find((each) => each.id === sessionId);
	if (session === undefined) return [];
	return card.position === 'GK' ? session.goalkeeper : session.outfield;
}

/** One rating's value on the card, or nothing when the data lacks it. */
export function ratingValue(
	ratings: CardRatings | undefined,
	name: RatingName
): number | undefined {
	const found = Object.entries(ratings ?? {}).find(([key]) => key === name)?.[1];
	return typeof found === 'number' ? found : undefined;
}

/** The last word of a name, for "Back to <name>". */
export function lastName(displayName: string): string {
	return displayName.split(' ').at(-1) ?? displayName;
}
