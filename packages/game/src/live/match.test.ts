import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { DIVISIONS } from '../divisions.ts';
import { ECONOMY_VERSION } from '../economy.ts';
import { aCard } from '../testing/cards.ts';
import {
	FULL_TIME_SECONDS,
	HALF_SECONDS,
	createLiveMatch,
	liveMatchPay,
	pause,
	resume,
	tickMatch
} from './match.ts';
import type { LiveMatch } from './match.ts';
import { IDLE_INPUTS, PITCH_LENGTH } from './pitch.ts';

const aSide = (prefix: string): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`) }))
];

const aMatch = (): LiveMatch => {
	const result = createLiveMatch(aSide('h'), aSide('a'));
	if (!result.ok) throw new Error(result.reason);
	return result.value;
};

const withScore = (match: LiveMatch, home: number, away: number): LiveMatch => ({
	...match,
	pitch: { ...match.pitch, score: { home, away } }
});

const tickTo = (from: LiveMatch, seconds: number): LiveMatch => {
	let match = from;
	while (match.seconds < seconds && match.phase !== 'over') match = tickMatch(match, IDLE_INPUTS);
	return match;
};

describe('createLiveMatch', () => {
	it('starts at 0 seconds in the first half with the home side to kick off', () => {
		const match = aMatch();
		expect(match).toMatchObject({ seconds: 0, half: 1, phase: 'playing', outcome: null });
		expect(match.pitch.kickOff).toBe('home');
	});

	it('refuses a side without five players', () => {
		expect(createLiveMatch(aSide('h').slice(1), aSide('a'))).toEqual({
			ok: false,
			reason: 'needs-five-players',
			side: 'home'
		});
	});
});

describe('tickMatch', () => {
	it('adds one step of play and moves the pitch', () => {
		const next = tickMatch(aMatch(), {
			...IDLE_INPUTS,
			home: { player: 1, direction: { x: 1, y: 0 } }
		});
		expect(next.seconds).toBeCloseTo(1 / 60, 10);
		expect(next.pitch.players.home[1]?.pos).not.toEqual(aMatch().pitch.players.home[1]?.pos);
	});

	it('starts the second half at 60 seconds with the away side to kick off', () => {
		const half = tickTo(aMatch(), HALF_SECONDS);
		expect(half).toMatchObject({ seconds: HALF_SECONDS, half: 2, phase: 'playing' });
		expect(half.pitch.kickOff).toBe('away');
		expect(half.pitch.ball.pos.x).toBe(PITCH_LENGTH / 2);
		expect(half.pitch.players.away[4]?.pos.x).toBeGreaterThan(PITCH_LENGTH / 2);
	});

	it('keeps the score across half time', () => {
		expect(tickTo(withScore(aMatch(), 2, 1), HALF_SECONDS).pitch.score).toEqual({
			home: 2,
			away: 1
		});
	});

	it('ends the match at 120 seconds', () => {
		const end = tickTo(aMatch(), FULL_TIME_SECONDS);
		expect(end).toMatchObject({ seconds: FULL_TIME_SECONDS, phase: 'over' });
	});

	it('changes nothing after full time', () => {
		const end = tickTo(aMatch(), FULL_TIME_SECONDS);
		expect(tickMatch(end, IDLE_INPUTS)).toEqual(end);
	});

	it('gives the win to the side ahead', () => {
		expect(tickTo(withScore(aMatch(), 0, 1), FULL_TIME_SECONDS).outcome).toBe('away');
		expect(tickTo(withScore(aMatch(), 3, 1), FULL_TIME_SECONDS).outcome).toBe('home');
	});

	it('marks a level match for penalties', () => {
		expect(tickTo(aMatch(), FULL_TIME_SECONDS).outcome).toBe('penalties');
	});

	it('counts a goal on the last step of a half', () => {
		const ready = tickTo(aMatch(), HALF_SECONDS - 1.5 / 60);
		const away = ready.pitch.players.away.map((player) => ({ ...player, pos: { x: 50, y: 5 } }));
		const shot = {
			...ready,
			pitch: {
				...ready.pitch,
				players: { ...ready.pitch.players, away },
				ball: {
					pos: { x: 99, y: 30 },
					vel: { x: 400, y: 0 },
					carrier: null,
					kicker: null,
					kickedBy: null
				}
			}
		};
		const next = tickMatch(shot, IDLE_INPUTS);
		expect(next.half).toBe(2);
		expect(next.pitch.score.home).toBe(1);
	});
});

describe('pause and resume', () => {
	it('changes nothing on a paused tick', () => {
		const paused = pause(aMatch());
		expect(tickMatch(paused, IDLE_INPUTS)).toEqual(paused);
	});

	it('runs the clock again after resume', () => {
		const next = tickMatch(resume(pause(aMatch())), IDLE_INPUTS);
		expect(next.seconds).toBeGreaterThan(0);
	});

	it('leaves a finished match alone', () => {
		const end = tickTo(aMatch(), FULL_TIME_SECONDS);
		expect(pause(end)).toEqual(end);
	});
});

describe('liveMatchPay', () => {
	it.each([
		['division-4', 4],
		['division-3', 5],
		['division-2', 6],
		['division-1', 8],
		['champions-league', 10]
	])('pays a win in %s', (division, coins) => {
		expect(liveMatchPay(division, true)).toEqual({ ok: true, value: coins });
	});

	it('pays what the division table pays', () => {
		for (const division of DIVISIONS) {
			expect(liveMatchPay(division.id, true)).toEqual({ ok: true, value: division.winCoins });
		}
	});

	it('pays nothing for a loss', () => {
		expect(liveMatchPay('division-1', false)).toEqual({ ok: true, value: 0 });
	});

	it('refuses an unknown division', () => {
		expect(liveMatchPay('division-9', true)).toEqual({ ok: false, reason: 'unknown-division' });
		expect(liveMatchPay('toString', true)).toEqual({ ok: false, reason: 'unknown-division' });
	});

	it('leaves the economy version alone', () => {
		expect(ECONOMY_VERSION).toBe(5);
	});
});
