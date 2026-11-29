import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { createRandom } from '../random.ts';
import { aCard } from '../testing/cards.ts';
import { chooseInput, switchPlayer, teammateMoves } from './brain.ts';
import { PITCH_LENGTH, PITCH_WIDTH, createPitch } from './pitch.ts';
import type { PitchState, Side } from './pitch.ts';

const aSide = (prefix: string): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`) }))
];
const start = (): PitchState => {
	const result = createPitch(aSide('h'), aSide('a'));
	if (!result.ok) throw new Error(result.reason);
	return result.value;
};

const point = fc.record({
	x: fc.double({ min: 0, max: PITCH_LENGTH, noNaN: true }),
	y: fc.double({ min: 0, max: PITCH_WIDTH, noNaN: true })
});
const carrier = fc.option(
	fc.record({ side: fc.constantFrom<Side>('home', 'away'), index: fc.integer({ min: 0, max: 4 }) }),
	{ nil: null }
);
const state: fc.Arbitrary<PitchState> = fc
	.record({
		home: fc.array(point, { minLength: 5, maxLength: 5 }),
		away: fc.array(point, { minLength: 5, maxLength: 5 }),
		ball: point,
		carrier
	})
	.map(({ home, away, ball, carrier: held }) => {
		const base = start();
		const place = (side: Side, spots: typeof home): PitchState['players']['home'] =>
			base.players[side].map((p, i) => ({ ...p, pos: spots[i] ?? p.pos }));
		const owner = held === null ? undefined : (held.side === 'home' ? home : away)[held.index];
		return {
			...base,
			players: { home: place('home', home), away: place('away', away) },
			ball: { ...base.ball, pos: owner ?? ball, carrier: held }
		};
	});

const sides = fc.constantFrom<Side>('home', 'away');
const divisions = fc.constantFrom(
	'division-4',
	'division-3',
	'division-2',
	'division-1',
	'champions-league'
);

describe('chooseInput properties', () => {
	it('gives a direction no longer than 1 and a player of that side', () => {
		fc.assert(
			fc.property(state, sides, divisions, fc.integer(), (s, side, division, seed) => {
				const input = chooseInput(s, side, division, createRandom(seed));
				expect(Math.hypot(input.direction.x, input.direction.y)).toBeLessThanOrEqual(1 + 1e-9);
				expect(input.player).toBeGreaterThanOrEqual(0);
				expect(input.player).toBeLessThan(5);
			})
		);
	});

	it('acts only when the chosen player carries the ball', () => {
		fc.assert(
			fc.property(state, sides, divisions, fc.integer(), (s, side, division, seed) => {
				const input = chooseInput(s, side, division, createRandom(seed));
				const holds = s.ball.carrier?.side === side && s.ball.carrier.index === input.player;
				if (!holds) expect(input.action ?? 'none').toBe('none');
			})
		);
	});

	it('never stands still with the ball', () => {
		fc.assert(
			fc.property(state, sides, divisions, fc.integer(), (s, side, division, seed) => {
				const input = chooseInput(s, side, division, createRandom(seed));
				const holds = s.ball.carrier?.side === side && s.ball.carrier.index === input.player;
				if (holds) expect(Math.hypot(input.direction.x, input.direction.y)).toBeGreaterThan(0);
			})
		);
	});

	it('gives the same choice for the same seed', () => {
		fc.assert(
			fc.property(state, sides, divisions, fc.integer(), (s, side, division, seed) => {
				expect(chooseInput(s, side, division, createRandom(seed))).toEqual(
					chooseInput(s, side, division, createRandom(seed))
				);
			})
		);
	});
});

describe('teammateMoves and switchPlayer properties', () => {
	it('moves nobody faster than 1 and leaves the keeper and the controlled player alone', () => {
		fc.assert(
			fc.property(state, sides, fc.integer({ min: 1, max: 4 }), (s, side, controlled) => {
				const moves = teammateMoves(s, side, controlled);
				expect(moves).toHaveLength(5);
				for (const [index, move] of moves.entries()) {
					expect(Math.hypot(move.x, move.y)).toBeLessThanOrEqual(1 + 1e-9);
					if (index === 0 || index === controlled) expect(move).toEqual({ x: 0, y: 0 });
				}
			})
		);
	});

	it('never walks a player out through a wall', () => {
		fc.assert(
			fc.property(state, sides, fc.integer({ min: 1, max: 4 }), (s, side, controlled) => {
				const moves = teammateMoves(s, side, controlled);
				for (const [index, move] of moves.entries()) {
					const pos = s.players[side][index]?.pos;
					if (pos === undefined) continue;
					if (pos.x <= 0) expect(move.x).toBeGreaterThanOrEqual(0);
					if (pos.x >= PITCH_LENGTH) expect(move.x).toBeLessThanOrEqual(0);
					if (pos.y <= 0) expect(move.y).toBeGreaterThanOrEqual(0);
					if (pos.y >= PITCH_WIDTH) expect(move.y).toBeLessThanOrEqual(0);
				}
			})
		);
	});

	it('switches to an outfield player', () => {
		fc.assert(
			fc.property(state, sides, (s, side) => {
				const picked = switchPlayer(s, side);
				expect(picked).toBeGreaterThanOrEqual(1);
				expect(picked).toBeLessThanOrEqual(4);
			})
		);
	});
});
