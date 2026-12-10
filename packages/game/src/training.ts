import type { Card, CardId } from './cards.ts';
import {
	MAX_RATING_BONUS,
	TRAINING_POINTS_PER_COIN,
	TRAINING_POINTS_PER_LEVEL
} from './economy.ts';
import { isFavourite } from './favourites.ts';
import type { CardTraining, PlayerState, RatingName } from './state.ts';

/** One training session and the ratings it trains for each kind of card. */
export interface TrainingSession {
	readonly id: string;
	readonly outfield: readonly RatingName[];
	readonly goalkeeper: readonly RatingName[];
}

/** The training sessions, with the ratings each one trains (ADR 0010 Amendment 1). */
export const TRAINING_SESSIONS: readonly TrainingSession[] = [
	{ id: 'shooting', outfield: ['shooting'], goalkeeper: ['kicking'] },
	{ id: 'goalkeeping', outfield: ['defending'], goalkeeper: ['diving', 'reflexes'] },
	{ id: 'dribbling', outfield: ['pace', 'dribbling'], goalkeeper: ['handling'] },
	{ id: 'juggling', outfield: ['passing'], goalkeeper: ['positioning'] }
];

/** What one round of training needs besides the player's state. */
export interface TrainingRound {
	readonly card: Card;
	readonly sessionId: string;
	/** A whole number from 0 to 10. */
	readonly points: number;
}

/** Why a round of training was refused. */
export type TrainingRefusal =
	'card-not-owned' | 'not-a-favourite' | 'unknown-session' | 'invalid-points';

/** The new state and what the round did, or the reason it was refused. A refusal changes nothing. */
export type TrainingResult =
	| {
			readonly ok: true;
			readonly value: {
				readonly state: PlayerState;
				readonly coins: number;
				readonly levelUp: boolean;
				/** Every rating the session trains was already at the maximum bonus. */
				readonly fullyTrained: boolean;
			};
	  }
	| { readonly ok: false; readonly reason: TrainingRefusal };

const NOT_TRAINED: CardTraining = { points: 0, level: 0, bonus: {} };

function trainingOf(state: PlayerState, cardId: CardId): CardTraining {
	// An own-property check, so a card id can never be mistaken for a built-in property.
	return Object.hasOwn(state.training, cardId)
		? (state.training[cardId] ?? NOT_TRAINED)
		: NOT_TRAINED;
}

/** Returns a card's training bonus by rating name. A card never trained has none. */
export function ratingBonus(
	state: PlayerState,
	cardId: CardId
): Readonly<Partial<Record<RatingName, number>>> {
	return trainingOf(state, cardId).bonus;
}

function refusalFor(state: PlayerState, round: TrainingRound): TrainingRefusal | undefined {
	const { card, points } = round;
	const copies = Object.hasOwn(state.collection, card.id) ? (state.collection[card.id] ?? 0) : 0;
	if (copies < 1) {
		return 'card-not-owned';
	}
	if (!isFavourite(state, card.id)) {
		return 'not-a-favourite';
	}
	if (!Number.isInteger(points) || points < 0 || points > TRAINING_POINTS_PER_LEVEL) {
		return 'invalid-points';
	}
	return undefined;
}

/** Adds a round's points to a favourite card's bar, and pays the coins the points earn. */
export function trainCard(state: PlayerState, round: TrainingRound): TrainingResult {
	const { card, sessionId, points } = round;
	const refusal = refusalFor(state, round);
	if (refusal !== undefined) {
		return { ok: false, reason: refusal };
	}
	const session = TRAINING_SESSIONS.find((candidate) => candidate.id === sessionId);
	if (session === undefined) {
		return { ok: false, reason: 'unknown-session' };
	}
	if (points === 0) {
		return { ok: true, value: { state, coins: 0, levelUp: false, fullyTrained: false } };
	}

	const trained = card.position === 'GK' ? session.goalkeeper : session.outfield;
	const before = trainingOf(state, card.id);
	const barTotal = before.points + points;
	const levelUp = barTotal >= TRAINING_POINTS_PER_LEVEL;
	const fullyTrained = trained.every((name) => (before.bonus[name] ?? 0) >= MAX_RATING_BONUS);
	const bonus: Partial<Record<RatingName, number>> = { ...before.bonus };
	if (levelUp) {
		for (const name of trained) {
			bonus[name] = Math.min(MAX_RATING_BONUS, (bonus[name] ?? 0) + 1);
		}
	}
	const coinTotal = state.trainingPointsTowardsCoin + points;
	const coins = Math.floor(coinTotal / TRAINING_POINTS_PER_COIN);
	return {
		ok: true,
		value: {
			state: {
				...state,
				coins: state.coins + coins,
				trainingPointsTowardsCoin: coinTotal - coins * TRAINING_POINTS_PER_COIN,
				training: {
					...state.training,
					[card.id]: {
						points: levelUp ? barTotal - TRAINING_POINTS_PER_LEVEL : barTotal,
						level: levelUp ? before.level + 1 : before.level,
						bonus
					}
				}
			},
			coins,
			levelUp,
			fullyTrained
		}
	};
}
