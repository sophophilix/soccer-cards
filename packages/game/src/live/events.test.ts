import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { aCard } from '../testing/cards.ts';
import { NO_EVENT_MEMORY, describeStep } from './events.ts';
import type { EventMemory, SurnameBook } from './events.ts';
import { createLiveMatch } from './match.ts';
import type { LiveMatch } from './match.ts';
import { IDLE_INPUTS } from './pitch.ts';
import type { BallState, PitchInputs, PlayerRef } from './pitch.ts';

const aSide = (prefix: string): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`) }))
];

const NAMES: SurnameBook = {
	'h-gk': 'Ward',
	'h-1': 'Kerr',
	'h-2': 'Fowler',
	'a-gk': 'Moss',
	'a-1': 'Gray',
	'a-2': 'Hill'
};

const aMatch = (): LiveMatch => {
	const result = createLiveMatch(aSide('h'), aSide('a'));
	if (!result.ok) throw new Error(result.reason);
	return { ...result.value, steps: 10 };
};

const looseBall: BallState = {
	pos: { x: 50, y: 30 },
	vel: { x: 0, y: 0 },
	carrier: null,
	kicker: null,
	kickedBy: null
};

const withBall = (match: LiveMatch, ball: Partial<BallState>): LiveMatch => ({
	...match,
	pitch: { ...match.pitch, ball: { ...looseBall, ...ball } }
});

const next = (match: LiveMatch, changes: Partial<LiveMatch> = {}): LiveMatch => ({
	...match,
	steps: match.steps + 1,
	...changes
});

const homeKick = (action: 'pass' | 'shoot'): PitchInputs => ({
	...IDLE_INPUTS,
	home: { player: 1, direction: { x: 1, y: 0 }, action }
});

const record = (
	before: LiveMatch,
	after: LiveMatch,
	inputs: PitchInputs = IDLE_INPUTS,
	memory: EventMemory = NO_EVENT_MEMORY
) => describeStep({ before, after, inputs, names: NAMES, memory });

const home1: PlayerRef = { side: 'home', index: 1 };

describe('describeStep', () => {
	it('names the kick-off on the first step', () => {
		const before = { ...aMatch(), steps: 0 };
		expect(record(before, next(before)).events).toEqual([{ kind: 'kick-off', step: 1 }]);
	});

	it('names nothing on a quiet step', () => {
		const before = aMatch();
		expect(record(before, next(before)).events).toEqual([]);
	});

	it('names a shot and its taker', () => {
		const before = withBall(aMatch(), { carrier: home1 });
		const after = withBall(next(before), { kicker: { by: home1, stepsLeft: 30 } });
		expect(record(before, after, homeKick('shoot')).events).toEqual([
			{ kind: 'shot', step: 11, side: 'home', by: 'Kerr' }
		]);
	});

	it('names a pass with its passer and receiver once a teammate takes it', () => {
		const before = withBall(aMatch(), { carrier: home1 });
		const flying = withBall(next(before), { kicker: { by: home1, stepsLeft: 30 } });
		const sent = record(before, flying, homeKick('pass'));
		expect(sent.events).toEqual([]);
		const taken = withBall(next(flying), { carrier: { side: 'home', index: 2 } });
		expect(record(flying, taken, IDLE_INPUTS, sent.memory).events).toEqual([
			{ kind: 'pass', step: 12, side: 'home', from: 'Kerr', to: 'Fowler' }
		]);
	});

	it('names only the passer when no teammate takes the pass', () => {
		const before = withBall(aMatch(), { carrier: home1 });
		const flying = withBall(next(before), { kicker: { by: home1, stepsLeft: 30 } });
		const { memory } = record(before, flying, homeKick('pass'));
		const stolen = withBall(next(flying), { carrier: { side: 'away', index: 2 } });
		expect(record(flying, stolen, IDLE_INPUTS, memory).events).toEqual([
			{ kind: 'pass', step: 12, side: 'home', from: 'Kerr', to: null }
		]);
	});

	it('names a tackle won by the computer side with its player', () => {
		const before = withBall(aMatch(), { carrier: home1 });
		const after = withBall(next(before), { carrier: { side: 'away', index: 2 } });
		expect(record(before, after).events).toEqual([
			{ kind: 'tackle', step: 11, side: 'away', by: 'Hill' }
		]);
	});

	it('names a save by the goalkeeper', () => {
		const before = withBall(aMatch(), { kicker: { by: home1, stepsLeft: 20 }, kickedBy: 'home' });
		const keeper: PlayerRef = { side: 'away', index: 0 };
		const after = withBall(next(before), { kicker: { by: keeper, stepsLeft: 30 }, kickedBy: 'away' });
		expect(record(before, after).events).toEqual([
			{ kind: 'save', step: 11, side: 'away', by: 'Moss' }
		]);
	});

	it('names a goal with its scorer, then the kick-off', () => {
		const before = withBall(aMatch(), { kicker: { by: home1, stepsLeft: 5 }, kickedBy: 'home' });
		const after = next(before, {
			pitch: { ...before.pitch, score: { home: 1, away: 0 }, lastScorer: 'home' }
		});
		expect(record(before, after, IDLE_INPUTS, { lastKick: home1, passFrom: null }).events).toEqual(
			[
				{ kind: 'goal', step: 11, side: 'home', scorer: 'Kerr' },
				{ kind: 'kick-off', step: 11 }
			]
		);
	});

	it('names an away goal with the computer player who shot', () => {
		const before = aMatch();
		const after = next(before, {
			pitch: { ...before.pitch, score: { home: 0, away: 1 }, lastScorer: 'away' }
		});
		const memory = { lastKick: { side: 'away', index: 1 } as const, passFrom: null };
		expect(record(before, after, IDLE_INPUTS, memory).events[0]).toEqual({
			kind: 'goal',
			step: 11,
			side: 'away',
			scorer: 'Gray'
		});
	});

	it('names no scorer when the last kick was by the other side', () => {
		const before = aMatch();
		const after = next(before, {
			pitch: { ...before.pitch, score: { home: 1, away: 0 }, lastScorer: 'home' }
		});
		const memory = { lastKick: { side: 'away', index: 1 } as const, passFrom: null };
		expect(record(before, after, IDLE_INPUTS, memory).events[0]).toMatchObject({ scorer: null });
	});

	it('gives the goal before half time when it comes on the last step of a half', () => {
		const before = aMatch();
		const after = next(before, {
			half: 2,
			pitch: { ...before.pitch, score: { home: 1, away: 0 }, lastScorer: 'home' }
		});
		expect(record(before, after).events.map((event) => event.kind)).toEqual([
			'goal',
			'half-time',
			'kick-off'
		]);
	});

	it('names half time with the kick-off that follows', () => {
		const before = aMatch();
		expect(record(before, next(before, { half: 2 })).events.map((event) => event.kind)).toEqual([
			'half-time',
			'kick-off'
		]);
	});

	it('names full time with no kick-off after it', () => {
		const before = aMatch();
		const after = next(before, { phase: 'over', outcome: 'penalties' });
		expect(record(before, after).events).toEqual([{ kind: 'full-time', step: 11 }]);
	});

	it('names a player the surname book lacks as null', () => {
		const before = withBall(aMatch(), { carrier: { side: 'home', index: 3 } });
		const after = withBall(next(before), { carrier: { side: 'away', index: 3 } });
		expect(record(before, after).events).toEqual([
			{ kind: 'tackle', step: 11, side: 'away', by: null }
		]);
	});
});
