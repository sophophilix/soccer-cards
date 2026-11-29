import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import { createRandom } from '../random.ts';
import { aCard } from '../testing/cards.ts';
import { FULL_TIME_SECONDS, createLiveMatch, pause, resume, tickMatch } from './match.ts';
import type { LiveMatch } from './match.ts';
import type { PitchInputs } from './pitch.ts';

const aSide = (prefix: string): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`) }))
];
const start = (): LiveMatch => {
	const result = createLiveMatch(aSide('h'), aSide('a'));
	if (!result.ok) throw new Error(result.reason);
	return result.value;
};

const axis = fc.double({ min: -2, max: 2, noNaN: true });
const sideInput = fc.record({
	player: fc.integer({ min: 0, max: 4 }),
	direction: fc.record({ x: axis, y: axis })
});
const inputs: fc.Arbitrary<PitchInputs> = fc.record({ home: sideInput, away: sideInput });

type Command =
	| { readonly kind: 'tick'; readonly inputs: PitchInputs }
	| { readonly kind: 'pause' }
	| { readonly kind: 'resume' };

const command: fc.Arbitrary<Command> = fc.oneof(
	{ weight: 8, arbitrary: inputs.map((one): Command => ({ kind: 'tick', inputs: one })) },
	{ weight: 1, arbitrary: fc.constant<Command>({ kind: 'pause' }) },
	{ weight: 1, arbitrary: fc.constant<Command>({ kind: 'resume' }) }
);
const commands = fc.array(command, { maxLength: 300 });

const apply = (
	match: LiveMatch,
	one: Command,
	random: ReturnType<typeof createRandom>
): LiveMatch => {
	if (one.kind === 'tick') return tickMatch(match, one.inputs, random);
	return one.kind === 'pause' ? pause(match) : resume(match);
};

const run = (list: readonly Command[], seed: number): LiveMatch[] => {
	const random = createRandom(seed);
	return list.reduce<LiveMatch[]>(
		(states, one) => [...states, apply(states[states.length - 1] ?? start(), one, random)],
		[start()]
	);
};

describe('a live match clock', () => {
	it('never passes full time or goes back', () => {
		fc.assert(
			fc.property(commands, fc.integer(), (list, seed) => {
				const clocks = run(list, seed).map((match) => match.seconds);
				expect(Math.max(...clocks)).toBeLessThanOrEqual(FULL_TIME_SECONDS);
				clocks.forEach((clock, index) => {
					expect(clock).toBeGreaterThanOrEqual(clocks[index - 1] ?? 0);
				});
			})
		);
	});

	it('gives equal states for the same seed and inputs', () => {
		fc.assert(
			fc.property(commands, fc.integer(), (list, seed) => {
				expect(run(list, seed)).toEqual(run(list, seed));
			})
		);
	});

	it('does not change while paused', () => {
		fc.assert(
			fc.property(inputs, fc.integer(), (one, seed) => {
				const paused = pause(start());
				expect(tickMatch(paused, one, createRandom(seed))).toEqual(paused);
			})
		);
	});
});
