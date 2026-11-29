import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { aCard } from '../testing/cards.ts';
import { IDLE_INPUTS, PITCH_LENGTH, PITCH_WIDTH, createPitch, step } from './pitch.ts';
import type { PitchState, Vec } from './pitch.ts';

const side = (prefix: string): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`) }))
];
const start = (vel: Vec): PitchState => {
	const result = createPitch(side('h'), side('a'));
	if (!result.ok) throw new Error(result.reason);
	return { ...result.value, ball: { ...result.value.ball, carrier: null, vel } };
};

const speed = fc.double({ min: -2000, max: 2000, noNaN: true });
const kick = fc.record({ x: speed, y: speed });
const steps = fc.integer({ min: 1, max: 300 });

const play = (from: PitchState, count: number): PitchState[] =>
	Array.from({ length: count }).reduce<PitchState[]>(
		(states) => [...states, step(states[states.length - 1] ?? from, IDLE_INPUTS)],
		[from]
	);

describe('pitch properties', () => {
	it('keeps the ball on the pitch', () => {
		fc.assert(
			fc.property(kick, steps, (vel, count) => {
				const onPitch = play(start(vel), count).every(
					({ ball }) =>
						ball.pos.x >= 0 &&
						ball.pos.x <= PITCH_LENGTH &&
						ball.pos.y >= 0 &&
						ball.pos.y <= PITCH_WIDTH
				);
				expect(onPitch).toBe(true);
			})
		);
	});

	it('gives equal states for two runs from the same start', () => {
		fc.assert(
			fc.property(kick, steps, (vel, count) => {
				expect(play(start(vel), count)).toEqual(play(start(vel), count));
			})
		);
	});
});
