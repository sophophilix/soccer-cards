import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { createRandom } from '../random.ts';
import { aCard } from '../testing/cards.ts';
import type { LiveEvent } from './events.ts';
import { playStep, startLiveGame } from './play.ts';
import type { ChildInput } from './play.ts';

const aSide = (prefix: string): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`) }))
];

const axis = fc.double({ min: -2, max: 2, noNaN: true });
const childInput: fc.Arbitrary<ChildInput> = fc.record({
	direction: fc.record({ x: axis, y: axis }),
	action: fc.constantFrom('none', 'pass', 'shoot', 'switch')
});

/** Plays the child's inputs, then idle steps to full time. */
const play = (inputs: readonly ChildInput[], seed: number): LiveEvent[] => {
	const started = startLiveGame(aSide('h'), aSide('a'), 'division-2', { 'h-1': 'Kerr' });
	if (!started.ok) throw new Error(started.reason);
	const random = createRandom(seed);
	let game = started.value;
	const events: LiveEvent[] = [];
	const idle: ChildInput = { direction: { x: 0, y: 0 } };
	for (let i = 0; game.match.phase === 'playing'; i += 1) {
		const result = playStep(game, inputs[i] ?? idle, random);
		game = result.game;
		events.push(...result.events);
	}
	return events;
};

describe('playStep properties', () => {
	it('gives events in step order with at most one full time', () => {
		fc.assert(
			fc.property(fc.array(childInput, { maxLength: 300 }), fc.integer(), (inputs, seed) => {
				const events = play(inputs, seed);
				const steps = events.map((event) => event.step);
				expect(steps).toEqual([...steps].sort((a, b) => a - b));
				expect(events.filter((event) => event.kind === 'full-time')).toHaveLength(1);
			}),
			{ numRuns: 5 }
		);
	});

	it('gives the same events for the same seed and inputs', () => {
		fc.assert(
			fc.property(fc.array(childInput, { maxLength: 300 }), fc.integer(), (inputs, seed) => {
				expect(play(inputs, seed)).toEqual(play(inputs, seed));
			}),
			{ numRuns: 3 }
		);
	});
});
