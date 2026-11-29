import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { createRandom } from '../random.ts';
import type { Random } from '../random.ts';
import { aCard } from '../testing/cards.ts';
import { REACTION_STEPS_BY_DIVISION } from './brain.ts';
import { NEW_COMPUTER_DRIVER, playComputer } from './computer.ts';
import type { ComputerDriver } from './computer.ts';
import { PITCH_LENGTH, createPitch, step } from './pitch.ts';
import type { PitchState, Side } from './pitch.ts';

type DivisionId = keyof typeof REACTION_STEPS_BY_DIVISION;

const never: Random = { nextInt: (min) => min, sample: (items) => [...items], chance: () => false };

const aSide = (prefix: string): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`) }))
];

const aPitch = (): PitchState => {
	const result = createPitch(aSide('h'), aSide('a'));
	if (!result.ok) throw new Error(result.reason);
	return result.value;
};

const looseBallAt = (x: number, y: number): PitchState => {
	const state = aPitch();
	return { ...state, ball: { ...state.ball, pos: { x, y }, carrier: null } };
};

/** How many calls pass before the side picks a new input, with the ball moved each call. */
function callsUntilNewChoice(division: DivisionId): number {
	const first = playComputer(NEW_COMPUTER_DRIVER, looseBallAt(70, 5), 'away', division, never);
	let driver: ComputerDriver = first.driver;
	for (let call = 1; call < 100; call += 1) {
		const next = playComputer(driver, looseBallAt(70, 55), 'away', division, never);
		if (next.input.direction.y !== first.input.direction.y) return call;
		driver = next.driver;
	}
	return 100;
}

describe('playComputer', () => {
	it('chooses on the first step', () => {
		const { input } = playComputer(NEW_COMPUTER_DRIVER, aPitch(), 'away', 'division-4', never);
		expect(input.direction.x).not.toBe(0);
	});

	it('holds the choice for the division steps, then chooses again', () => {
		expect(callsUntilNewChoice('division-4')).toBe(REACTION_STEPS_BY_DIVISION['division-4']);
	});

	it('reacts sooner in champions-league than in division-4', () => {
		expect(callsUntilNewChoice('champions-league')).toBe(
			REACTION_STEPS_BY_DIVISION['champions-league']
		);
		expect(callsUntilNewChoice('champions-league')).toBeLessThan(callsUntilNewChoice('division-4'));
	});

	it('does not repeat a kick while it holds the choice', () => {
		const state = aPitch();
		const near: PitchState = {
			...state,
			players: {
				...state.players,
				away: state.players.away.map((p, i) => (i === 4 ? { ...p, pos: { x: 10, y: 30 } } : p))
			},
			ball: { ...state.ball, carrier: { side: 'away', index: 4 } }
		};
		const first = playComputer(NEW_COMPUTER_DRIVER, near, 'away', 'division-4', never);
		const held = playComputer(first.driver, near, 'away', 'division-4', never);
		expect(first.input.action).toBe('shoot');
		expect(held.input.action).toBeUndefined();
		expect(held.input.player).toBe(first.input.player);
	});

	it('starts fresh from a new driver, as at the kick-off after half time', () => {
		const used = playComputer(NEW_COMPUTER_DRIVER, looseBallAt(70, 5), 'away', 'division-4', never);
		const fresh = playComputer(
			NEW_COMPUTER_DRIVER,
			looseBallAt(70, 55),
			'away',
			'division-4',
			never
		);
		const held = playComputer(used.driver, looseBallAt(70, 55), 'away', 'division-4', never);
		expect(fresh.input.direction.y).not.toBe(held.input.direction.y);
	});
});

describe('computer against computer', () => {
	const play = (seed: number): PitchState => {
		const random = createRandom(seed);
		let drivers: Record<Side, ComputerDriver> = {
			home: NEW_COMPUTER_DRIVER,
			away: NEW_COMPUTER_DRIVER
		};
		let state = aPitch();
		for (let i = 0; i < 600; i += 1) {
			const home = playComputer(drivers.home, state, 'home', 'division-2', random);
			const away = playComputer(drivers.away, state, 'away', 'division-2', random);
			drivers = { home: home.driver, away: away.driver };
			state = step(state, { home: home.input, away: away.input }, random);
		}
		return state;
	};

	it('moves the ball and keeps every player on the pitch', () => {
		const end = play(7);
		const everyone = [...end.players.home, ...end.players.away];
		expect(end.ball.pos).not.toEqual(aPitch().ball.pos);
		expect(everyone.every((p) => p.pos.x >= 0 && p.pos.x <= PITCH_LENGTH && p.pos.y >= 0)).toBe(
			true
		);
	});

	it('gives equal states for the same seed', () => {
		expect(play(11)).toEqual(play(11));
	});
});
