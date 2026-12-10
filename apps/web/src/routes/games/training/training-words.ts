import type { Card, RatingName, TrainingSession } from '@soccer-cards/game';
import type { CardRatings } from '../../../lib/cards/card-back.ts';

const BAR_STEP_PERCENT = 10;

/** A bar of 0 to 9 points as a percent. */
export function barPercent(points: number): number {
	return points * BAR_STEP_PERCENT;
}

/** The ratings a session trains on this card, such as "Pace 80 +1 · Dribbling 75". */
export function ratingLine(
	card: Card,
	session: TrainingSession,
	ratings: CardRatings | undefined,
	bonus: Readonly<Partial<Record<RatingName, number>>> = {}
): string {
	return (card.position === 'GK' ? session.goalkeeper : session.outfield)
		.map((name) => {
			const found = Object.entries(ratings ?? {}).find(([key]) => key === name)?.[1];
			const label = `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
			return [label, found, bonus[name] === undefined ? '' : `+${String(bonus[name])}`]
				.filter((part) => part !== undefined && part !== '')
				.join(' ');
		})
		.join(' · ');
}

/** The last word of a name, for "Back to <name>". */
export function lastName(displayName: string): string {
	return displayName.split(' ').at(-1) ?? displayName;
}
