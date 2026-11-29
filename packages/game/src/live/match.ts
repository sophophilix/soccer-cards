import type { Card } from '../cards.ts';
import { WIN_COINS_BY_DIVISION } from '../economy.ts';
import type { Random } from '../random.ts';
import { STEP_SECONDS, createPitch, step } from './pitch.ts';
import type { PitchInputs, PitchRefusal, PitchState, Side } from './pitch.ts';

/** Each half is 1 minute of play. */
export const HALF_SECONDS = 60;
/** Two halves. */
export const FULL_TIME_SECONDS = HALF_SECONDS * 2;

const STEPS_PER_SECOND = Math.round(1 / STEP_SECONDS);
const HALF_STEPS = HALF_SECONDS * STEPS_PER_SECOND;
const FULL_TIME_STEPS = FULL_TIME_SECONDS * STEPS_PER_SECOND;

/** The winning side, or `penalties` when the match ended level. */
export type LiveOutcome = Side | 'penalties';

/** A pitch with a clock. The clock counts only steps taken while playing. */
export interface LiveMatch {
	readonly pitch: PitchState;
	/** The pitch at kick-off, which half time puts back. */
	readonly kickOffPitch: PitchState;
	/** Whole steps of play so far. */
	readonly steps: number;
	/** Seconds of play so far, from 0 to 120. */
	readonly seconds: number;
	readonly half: 1 | 2;
	readonly phase: 'playing' | 'paused' | 'over';
	/** Set once the match is over. */
	readonly outcome: LiveOutcome | null;
}

export type LiveMatchResult =
	| { readonly ok: true; readonly value: LiveMatch }
	| { readonly ok: false; readonly reason: PitchRefusal; readonly side: Side };

/** Sets up a match at 0 seconds, in the first half, with the home side to kick off. */
export function createLiveMatch(home: readonly Card[], away: readonly Card[]): LiveMatchResult {
	const pitch = createPitch(home, away);
	if (!pitch.ok) return pitch;
	return {
		ok: true,
		value: {
			pitch: pitch.value,
			kickOffPitch: pitch.value,
			steps: 0,
			seconds: 0,
			half: 1,
			phase: 'playing',
			outcome: null
		}
	};
}

function outcomeOf(score: PitchState['score']): LiveOutcome {
	if (score.home === score.away) return 'penalties';
	return score.home > score.away ? 'home' : 'away';
}

/** Steps the pitch once and adds one step of play. A paused or finished match is returned as it is. */
export function tickMatch(match: LiveMatch, inputs: PitchInputs, random?: Random): LiveMatch {
	if (match.phase !== 'playing') return match;
	const steps = match.steps + 1;
	const stepped = step(match.pitch, inputs, random);
	const clock = { steps, seconds: steps / STEPS_PER_SECOND };
	if (steps >= FULL_TIME_STEPS) {
		return { ...match, ...clock, pitch: stepped, phase: 'over', outcome: outcomeOf(stepped.score) };
	}
	if (steps === HALF_STEPS) {
		const pitch: PitchState = {
			...match.kickOffPitch,
			score: stepped.score,
			lastScorer: stepped.lastScorer,
			kickOff: 'away'
		};
		return { ...match, ...clock, pitch, half: 2 };
	}
	return { ...match, ...clock, pitch: stepped };
}

/** Stops the clock. A finished match stays as it is. */
export function pause(match: LiveMatch): LiveMatch {
	return match.phase === 'playing' ? { ...match, phase: 'paused' } : match;
}

/** Starts the clock again after a pause. */
export function resume(match: LiveMatch): LiveMatch {
	return match.phase === 'paused' ? { ...match, phase: 'playing' } : match;
}

export type LiveMatchPayResult =
	| { readonly ok: true; readonly value: number }
	| { readonly ok: false; readonly reason: 'unknown-division' };

/** The coins a live match pays: the match win pay of the division, or 0 for a loss. */
export function liveMatchPay(division: string, won: boolean): LiveMatchPayResult {
	if (!Object.hasOwn(WIN_COINS_BY_DIVISION, division)) {
		return { ok: false, reason: 'unknown-division' };
	}
	const coins = WIN_COINS_BY_DIVISION[division as keyof typeof WIN_COINS_BY_DIVISION];
	return { ok: true, value: won ? coins : 0 };
}
