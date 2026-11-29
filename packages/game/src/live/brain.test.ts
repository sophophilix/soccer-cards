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
const p = (x: number, y = MID): Vec => ({ x, y });
const BACK = [p(1), p(5, 10), p(5, 20), p(5, 40), p(5, 50)];

const aSide = (prefix: string): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`) }))
];

/** A pitch with players put at the spots given, the rest at BACK. Home player 1 holds the ball if `held`. */
const scene = (home: Vec[], away: Vec[], ball: Vec, held = false): PitchState => {
	const result = createPitch(aSide('h'), aSide('a'));
	if (!result.ok) throw new Error(result.reason);
	const place = (side: Side, spots: Vec[]): PitchState['players']['home'] =>
		result.value.players[side].map((one, i) => ({ ...one, pos: spots[i] ?? BACK[i] ?? one.pos }));
	const carrier = held ? ({ side: 'home', index: 1 } as const) : null;
	return {
		...result.value,
		players: { home: place('home', home), away: place('away', away) },
		ball: { ...result.value.ball, pos: ball, carrier }
	};
};

const carrying = (at: Vec, away: Vec[] = []): PitchState => scene([p(1), at], away, at, true);
const choose = (state: PitchState, random = never, side: Side = 'home') =>
	chooseInput(state, side, 'division-4', random);

describe('chooseInput', () => {
	it('chases a loose ball with the nearest outfield player', () => {
		const input = choose(scene([p(1), p(5, 5), p(5, 55), p(40, 30)], [], p(45, 30)));
		expect(input.player).toBe(3);
		expect(input.direction.x).toBeGreaterThan(0);
		expect(input.action ?? 'none').toBe('none');
	});

	it('presses the carrier with the nearest player of the other side', () => {
		const input = choose(carrying(p(40), [p(99), p(5, 5), p(45)]), never, 'away');
		expect(input.player).toBe(2);
		expect(input.direction.x).toBeLessThan(0);
	});

	it('passes forward when a marker is close and a teammate is ahead', () => {
		const state = scene(
			[p(1), p(40), p(60, 20)],
			[p(99), p(40 + MARKED_DISTANCE - 1)],
			p(40),
			true
		);
		expect(choose(state).action).toBe('pass');
	});

	it('runs on when marked with no teammate ahead', () => {
		const input = choose(scene([p(1), p(60), p(50, 20)], [p(99), p(61)], p(60), true));
		expect(input.action ?? 'none').toBe('none');
		expect(input.direction.x).toBeGreaterThan(0);
	});

	it('shoots when near the goal and runs on when far', () => {
		const near = choose(carrying(p(PITCH_LENGTH - SHOOT_DISTANCE + 1)));
		const far = choose(carrying(p(30)));
		expect(near.action).toBe('shoot');
		expect(far.action ?? 'none').toBe('none');
		expect(far.direction.x).toBeGreaterThan(0);
	});

	it('runs on from the goal point itself', () => {
		expect(choose(carrying(p(PITCH_LENGTH))).direction.x).toBe(1);
	});

	it('sends a chaser the wrong way on a mistake', () => {
		const state = scene([p(1), p(5, 5), p(5, 55), p(40, 30)], [], p(45, 30));
		expect(choose(state, always).direction.y).toBeGreaterThan(0);
	});

	it('drops the kick but keeps running on a mistake', () => {
		const input = choose(carrying(p(PITCH_LENGTH - 5)), always);
		expect(input.action ?? 'none').toBe('none');
		expect(input.direction.x).toBeGreaterThan(0);
	});

	it('makes fewer mistakes in a higher division over a fixed seed', () => {
		const state = carrying(p(PITCH_LENGTH - 5));
		const shots = (division: 'division-4' | 'champions-league'): number => {
			const random = createRandom(7);
			return Array.from({ length: 400 }).filter(
				() => chooseInput(state, 'home', division, random).action === 'shoot'
			).length;
		};
		expect(shots('champions-league')).toBeGreaterThan(shots('division-4'));
	});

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
		expect(reaction).toEqual([...new Set(reaction)].sort((a, b) => b - a));
		expect(mistakes).toEqual([...new Set(mistakes)].sort((a, b) => b - a));
	});
});

describe('switchPlayer', () => {
	it('picks the outfield player nearest the ball, never the goalkeeper', () => {
		const state = scene([p(50), p(5, 5), p(48), p(5, 55), p(52)], [], p(50));
		expect(switchPlayer(state, 'home')).toBe(2);
	});
});

describe('teammateMoves', () => {
	it('sends the nearest other outfield player after a loose ball', () => {
		const moves = teammateMoves(
			scene([p(1), p(5, 5), p(40, 10), p(40, 30)], [], p(45, 30)),
			'home',
			1
		);
		expect(moves[3]?.x).toBeGreaterThan(0.99);
		expect(moves[2]?.x).toBeLessThan(0.99);
	});

	it('stands a player who is already in shape', () => {
		const state = scene([p(1), p(50), p(32, 45)], [], p(50), true);
		expect(teammateMoves(state, 'home', 1)[2]).toEqual({ x: 0, y: 0 });
	});

	it('moves a player who is out of shape back towards their spot', () => {
		const state = scene([p(1), p(50), p(90, 55)], [], p(50), true);
		expect(teammateMoves(state, 'home', 1)[2]?.x).toBeLessThan(0);
	});
});
