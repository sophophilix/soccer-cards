import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { createRandom } from '../random.ts';
import { aCard } from '../testing/cards.ts';
import { chooseInput, teammateMoves } from './brain.ts';
import { PITCH_LENGTH, PITCH_WIDTH, createPitch } from './pitch.ts';
import type { PitchState, Side } from './pitch.ts';

const aSide = (prefix: string): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`) }))
];
const result = createPitch(aSide('h'), aSide('a'));
if (!result.ok) throw new Error(result.reason);
const start = result.value;

const point = fc.record({
	x: fc.double({ min: 0, max: PITCH_LENGTH, noNaN: true }),
	y: fc.double({ min: 0, max: PITCH_WIDTH, noNaN: true })
});
const sides = fc.constantFrom<Side>('home', 'away');
const spots = fc.array(point, { minLength: 5, maxLength: 5 });
const holder = fc.option(fc.record({ side: sides, index: fc.integer({ min: 0, max: 4 }) }), {
	nil: null
});
const state: fc.Arbitrary<PitchState> = fc
	.record({ home: spots, away: spots, ball: point, carrier: holder })
	.map(({ home, away, ball, carrier }) => {
		const place = (side: Side, at: typeof home): PitchState['players']['home'] =>
			start.players[side].map((p, i) => ({ ...p, pos: at[i] ?? p.pos }));
		const owner =
			carrier === null ? undefined : (carrier.side === 'home' ? home : away)[carrier.index];
		return {
			...start,
			players: { home: place('home', home), away: place('away', away) },
			ball: { ...start.ball, pos: owner ?? ball, carrier }
		};
	});
const divisions = fc.constantFrom(
	'division-4',
	'division-3',
	'division-2',
	'division-1',
	'champions-league'
);
const length = (v: { x: number; y: number }): number => Math.hypot(v.x, v.y);

describe('chooseInput properties', () => {
	it('gives the same choice for a seed, a direction no longer than 1, and acts and moves only as the carrier can', () => {
		fc.assert(
			fc.property(state, sides, divisions, fc.integer(), (s, side, division, seed) => {
				const input = chooseInput(s, side, division, createRandom(seed));
				expect(input).toEqual(chooseInput(s, side, division, createRandom(seed)));
				const holds = s.ball.carrier?.side === side && s.ball.carrier.index === input.player;
				expect(length(input.direction)).toBeLessThanOrEqual(1 + 1e-9);
				expect(input.player).toBeLessThan(5);
				if (!holds) expect(input.action ?? 'none').toBe('none');
				if (holds) expect(length(input.direction)).toBeGreaterThan(0);
			})
		);
	});
});

describe('teammateMoves properties', () => {
	it('moves nobody faster than 1 or through a wall, and leaves the keeper and controlled player', () => {
		fc.assert(
			fc.property(state, sides, fc.integer({ min: 1, max: 4 }), (s, side, controlled) => {
				const moves = teammateMoves(s, side, controlled);
				expect(moves).toHaveLength(5);
				for (const [index, move] of moves.entries()) {
					const pos = s.players[side][index]?.pos ?? { x: 50, y: 30 };
					expect(length(move)).toBeLessThanOrEqual(1 + 1e-9);
					if (pos.x <= 0) expect(move.x).toBeGreaterThanOrEqual(0);
					if (pos.x >= PITCH_LENGTH) expect(move.x).toBeLessThanOrEqual(0);
					if (pos.y <= 0) expect(move.y).toBeGreaterThanOrEqual(0);
					if (pos.y >= PITCH_WIDTH) expect(move.y).toBeLessThanOrEqual(0);
					if (index === 0 || index === controlled) expect(length(move)).toBe(0);
				}
			})
		);
	});
});
