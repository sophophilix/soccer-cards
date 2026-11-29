import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { createRandom } from '../random.ts';
import type { Random } from '../random.ts';
import { aCard } from '../testing/cards.ts';
import {
	MARKED_DISTANCE,
	MISTAKE_CHANCE_BY_DIVISION,
	REACTION_STEPS_BY_DIVISION,
	SHOOT_DISTANCE,
	chooseInput,
	switchPlayer,
	teammateMoves
} from './brain.ts';
import { PITCH_LENGTH, PITCH_WIDTH, createPitch } from './pitch.ts';
import type { PitchState, Side, Vec } from './pitch.ts';

const MID = PITCH_WIDTH / 2;
const never: Random = { nextInt: (min) => min, sample: (items) => [...items], chance: () => false };
const always: Random = { ...never, chance: () => true };

const aSide = (prefix: string): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`) }))
];

const aPitch = (): PitchState => {
	const result = createPitch(aSide('h'), aSide('a'));
	if (!result.ok) throw new Error(result.reason);
	return result.value;
};

const at = (state: PitchState, side: Side, index: number, pos: Vec): PitchState => ({
	...state,
	players: {
		...state.players,
		[side]: state.players[side].map((p, i) => (i === index ? { ...p, pos } : p))
	}
});

/** A loose ball at `ball`, with home players 1 to 4 placed at `spots`. */
const looseWith = (ball: Vec, spots: readonly Vec[]): PitchState => {
	const base = aPitch();
	return {
		...base,
		players: {
			...base.players,
			home: base.players.home.map((p, i) => ({ ...p, pos: spots[i - 1] ?? p.pos }))
		},
		ball: { ...base.ball, pos: ball, carrier: null }
	};
};

/** Home player 1 carries the ball at `pos`, every other outfield player far away. */
const carrying = (pos: Vec): PitchState => {
	const base = aPitch();
	const far = (side: Side): PitchState['players']['home'] =>
		base.players[side].map((p, i) => (i === 0 ? p : { ...p, pos: { x: 50, y: 2 + i } }));
	const home = far('home').map((p, i) => (i === 1 ? { ...p, pos } : p));
	return {
		...base,
		players: { home, away: far('away') },
		ball: { ...base.ball, pos, carrier: { side: 'home', index: 1 } }
	};
};

describe('chooseInput', () => {
	it('chases a loose ball with the nearest outfield player', () => {
		const state = looseWith({ x: 45, y: 30 }, [
			{ x: 5, y: 5 },
			{ x: 5, y: 55 },
			{ x: 40, y: 30 },
			{ x: 5, y: 30 }
		]);
		const input = chooseInput(state, 'home', 'division-4', never);
		expect(input.player).toBe(3);
		expect(input.direction.x).toBeGreaterThan(0);
		expect(input.action ?? 'none').toBe('none');
	});

	it('passes forward when a marker is close and a teammate is ahead', () => {
		const marked = at(
			at(carrying({ x: 40, y: MID }), 'away', 1, { x: 40 + MARKED_DISTANCE - 1, y: MID }),
			'home',
			2,
			{ x: 60, y: 20 }
		);
		expect(chooseInput(marked, 'home', 'division-4', never).action).toBe('pass');
	});

	it('does not pass when a marker is close but no teammate is ahead', () => {
		const marked = at(carrying({ x: 60, y: MID }), 'away', 1, { x: 61, y: MID });
		const input = chooseInput(marked, 'home', 'division-4', never);
		expect(input.action).not.toBe('pass');
		expect(input.direction.x).toBeGreaterThan(0);
	});

	it('shoots when near the goal', () => {
		const near = carrying({ x: PITCH_LENGTH - SHOOT_DISTANCE + 1, y: MID });
		expect(chooseInput(near, 'home', 'division-4', never).action).toBe('shoot');
	});

	it('runs towards goal when far from it and unmarked', () => {
		const input = chooseInput(carrying({ x: 30, y: MID }), 'home', 'division-4', never);
		expect(input.action ?? 'none').toBe('none');
		expect(input.direction.x).toBeGreaterThan(0);
	});

	it('runs the other way for the away side', () => {
		const base = carrying({ x: 60, y: MID });
		const away: PitchState = {
			...base,
			ball: { ...base.ball, carrier: { side: 'away', index: 1 } }
		};
		expect(
			chooseInput(at(away, 'away', 1, { x: 60, y: MID }), 'away', 'division-4', never).direction.x
		).toBeLessThan(0);
	});

	it('presses the carrier with the nearest player when the other side has the ball', () => {
		const state = at(carrying({ x: 40, y: MID }), 'away', 2, { x: 45, y: MID });
		const input = chooseInput(state, 'away', 'division-4', never);
		expect(input.player).toBe(2);
		expect(input.direction.x).toBeLessThan(0);
	});

	it('drops the kick but keeps running on a mistake', () => {
		const input = chooseInput(
			carrying({ x: PITCH_LENGTH - 5, y: MID }),
			'home',
			'division-4',
			always
		);
		expect(input.action ?? 'none').toBe('none');
		expect(Math.hypot(input.direction.x, input.direction.y)).toBeGreaterThan(0);
	});

	it('makes fewer mistakes in a higher division over a fixed seed', () => {
		const state = carrying({ x: PITCH_LENGTH - 5, y: MID });
		const shots = (division: 'division-4' | 'champions-league'): number => {
			const random = createRandom(7);
			return Array.from({ length: 400 }).filter(
				() => chooseInput(state, 'home', division, random).action === 'shoot'
			).length;
		};
		expect(shots('champions-league')).toBeGreaterThan(shots('division-4'));
	});

	it('gives the same input for the same seed and state', () => {
		const state = carrying({ x: 80, y: MID });
		expect(chooseInput(state, 'home', 'division-2', createRandom(3))).toEqual(
			chooseInput(state, 'home', 'division-2', createRandom(3))
		);
	});
});

describe('division table', () => {
	it('reacts sooner and errs less in each higher division', () => {
		const ids = [
			'division-4',
			'division-3',
			'division-2',
			'division-1',
			'champions-league'
		] as const;
		const reaction = ids.map((id) => REACTION_STEPS_BY_DIVISION[id]);
		const mistakes = ids.map((id) => MISTAKE_CHANCE_BY_DIVISION[id]);
		expect(reaction).toEqual([...reaction].sort((a, b) => b - a));
		expect(mistakes).toEqual([...mistakes].sort((a, b) => b - a));
		expect(new Set(reaction).size).toBe(5);
		expect(new Set(mistakes).size).toBe(5);
	});
});

describe('switchPlayer', () => {
	it('picks the outfield player nearest the ball, never the goalkeeper', () => {
		const base = at(at(aPitch(), 'home', 0, { x: 50, y: MID }), 'home', 4, { x: 52, y: MID });
		const state = { ...base, ball: { ...base.ball, pos: { x: 50, y: MID } } };
		expect(switchPlayer(state, 'home')).toBe(4);
	});

	it('breaks a tie with the lower index', () => {
		const base = aPitch();
		const spots: readonly Vec[] = [
			{ x: 2, y: MID },
			{ x: 5, y: 5 },
			{ x: 48, y: MID },
			{ x: 52, y: MID },
			{ x: 5, y: 55 }
		];
		const state: PitchState = {
			...base,
			players: {
				...base.players,
				home: base.players.home.map((p, i) => ({ ...p, pos: spots[i] ?? p.pos }))
			},
			ball: { ...base.ball, pos: { x: 50, y: MID } }
		};
		expect(switchPlayer(state, 'home')).toBe(2);
	});
});

describe('teammateMoves', () => {
	it('leaves the controlled player and the goalkeeper to their own inputs', () => {
		const moves = teammateMoves(aPitch(), 'home', 3);
		expect(moves).toHaveLength(5);
		expect(moves[3]).toEqual({ x: 0, y: 0 });
		expect(moves[0]).toEqual({ x: 0, y: 0 });
	});

	it('sends the nearest other outfield player after a loose ball', () => {
		const state = looseWith({ x: 45, y: 30 }, [
			{ x: 5, y: 5 },
			{ x: 40, y: 10 },
			{ x: 40, y: 30 },
			{ x: 5, y: 30 }
		]);
		const moves = teammateMoves(state, 'home', 1);
		expect(moves[3]?.x).toBeGreaterThan(0);
		expect(moves[3]?.y).toBeCloseTo(0);
	});

	it('moves a player who is out of shape back towards their spot', () => {
		const base = at(carrying({ x: 50, y: MID }), 'away', 1, { x: 50, y: MID });
		const state = at(base, 'home', 2, { x: 90, y: 55 });
		const moves = teammateMoves(state, 'home', 1);
		expect(moves[2]?.x).toBeLessThan(0);
	});

	it('presses the carrier with the nearest teammate when the other side has the ball', () => {
		const base = carrying({ x: 60, y: MID });
		const away: PitchState = {
			...base,
			ball: { ...base.ball, carrier: { side: 'away', index: 1 } }
		};
		const state = at(at(away, 'away', 1, { x: 60, y: MID }), 'home', 3, { x: 50, y: MID });
		const moves = teammateMoves(state, 'home', 1);
		expect(moves[3]?.x).toBeGreaterThan(0);
	});
});
