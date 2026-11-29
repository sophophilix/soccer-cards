import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { aCard } from '../testing/cards.ts';
import { PITCH_LENGTH, PITCH_WIDTH, STEP_SECONDS, createPitch, step, topSpeed } from './pitch.ts';
import type { PitchInputs, PitchState, Vec } from './pitch.ts';

const overall = fc.integer({ min: 1, max: 99 });
const side = (prefix: string, level: number): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK', overall: level }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`), overall: level }))
];
const start = (home: number, away: number): PitchState => {
	const result = createPitch(side('h', home), side('a', away));
	if (!result.ok) throw new Error(result.reason);
	return result.value;
};

const axis = fc.double({ min: -3, max: 3, noNaN: true });
const sideInput = fc.record({
	player: fc.integer({ min: 0, max: 4 }),
	direction: fc.record({ x: axis, y: axis })
});
const inputs: fc.Arbitrary<PitchInputs> = fc.record({ home: sideInput, away: sideInput });
const runs = fc.array(inputs, { minLength: 1, maxLength: 120 });
const kick = fc.record({
	x: fc.double({ min: -2000, max: 2000, noNaN: true }),
	y: fc.double({ min: -2000, max: 2000, noNaN: true })
});

const play = (from: PitchState, all: readonly PitchInputs[]): PitchState[] =>
	all.reduce<PitchState[]>(
		(states, one) => [...states, step(states[states.length - 1] ?? from, one)],
		[from]
	);

const isOnPitch = (pos: Vec): boolean =>
	pos.x >= 0 && pos.x <= PITCH_LENGTH && pos.y >= 0 && pos.y <= PITCH_WIDTH;
const goals = (state: PitchState): number => state.score.home + state.score.away;

describe('pitch properties', () => {
	it('keeps the ball and every player on the pitch', () => {
		fc.assert(
			fc.property(overall, runs, kick, (level, all, vel) => {
				const first = start(level, level);
				const kicked = { ...first, ball: { ...first.ball, carrier: null, vel } };
				const states = play(kicked, all).slice(1);
				const positions = states.flatMap((s) => [
					s.ball.pos,
					...s.players.home.map((p) => p.pos),
					...s.players.away.map((p) => p.pos)
				]);
				expect(positions.every(isOnPitch)).toBe(true);
			})
		);
	});

	it('never moves a player faster than their top speed', () => {
		fc.assert(
			fc.property(overall, runs, (level, all) => {
				const states = play(start(level, level), all);
				const limit = topSpeed(level) * STEP_SECONDS + 1e-9;
				const fastest = states.slice(1).map((state, i) => {
					const before = states[i] ?? state;
					// A goal moves everyone back to kick-off, which is not running.
					if (goals(state) !== goals(before)) return 0;
					return Math.max(
						...(['home', 'away'] as const).flatMap((key) =>
							state.players[key].map((p, n) => {
								const from = before.players[key][n]?.pos ?? p.pos;
								return Math.hypot(p.pos.x - from.x, p.pos.y - from.y);
							})
						)
					);
				});
				expect(Math.max(...fastest)).toBeLessThanOrEqual(limit);
			})
		);
	});

	it('keeps every player on the pitch and under top speed while teammates run on their own', () => {
		fc.assert(
			fc.property(overall, runs, (level, all) => {
				const idle = all.map(() => ({
					home: { player: 1, direction: { x: 0, y: 0 } },
					away: { player: 1, direction: { x: 0, y: 0 } }
				}));
				const states = play(start(level, level), idle);
				const limit = topSpeed(level) * STEP_SECONDS + 1e-9;
				const steps = states.slice(1).map((state, i) => {
					const before = states[i] ?? state;
					if (goals(state) !== goals(before)) return 0;
					return Math.max(
						...(['home', 'away'] as const).flatMap((key) =>
							state.players[key].map((p, n) => {
								const from = before.players[key][n]?.pos ?? p.pos;
								return Math.hypot(p.pos.x - from.x, p.pos.y - from.y);
							})
						)
					);
				});
				const everyone = states.flatMap((s) => [
					...s.players.home.map((p) => p.pos),
					...s.players.away.map((p) => p.pos)
				]);
				expect(Math.max(...steps)).toBeLessThanOrEqual(limit);
				expect(everyone.every(isOnPitch)).toBe(true);
			})
		);
	});

	it('gives equal states for two runs with the same inputs', () => {
		fc.assert(
			fc.property(overall, overall, runs, (home, away, all) => {
				expect(play(start(home, away), all)).toEqual(play(start(home, away), all));
			})
		);
	});
});
