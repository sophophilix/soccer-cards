import { createRandom } from '@soccer-cards/game';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { chooseLines, type Call } from './choose.ts';
import { aLead, aList, anEmptyMemory, aSecond } from './commentary-fixtures.ts';

const EVENTS = [
	'kickoff',
	'goal',
	'save',
	'wide',
	'halftime',
	'fulltime',
	'pk-goal',
	'pk-save',
	'pk-miss'
] as const;
const TAGS = ['any', 'first-goal', 'equaliser', 'late-goal', 'big-lead', 'second-miss'] as const;

const lineArb = fc.oneof(
	fc
		.record({
			n: fc.nat(),
			event: fc.constantFrom(...EVENTS),
			level: fc.constantFrom('calm', 'building', 'huge')
		})
		.map(({ n, event, level }) => aLead(`l${String(n)}`, event, level)),
	fc
		.record({ n: fc.nat(), event: fc.constantFrom(...EVENTS), tag: fc.constantFrom(...TAGS) })
		.map(({ n, event, tag }) => aSecond(`s${String(n)}`, event, [tag]))
);
const scoreArb = fc.record({ child: fc.nat(6), ai: fc.nat(6) });
const callArb: fc.Arbitrary<Call> = fc.record({
	event: fc.constantFrom(...EVENTS),
	minute: fc.integer({ min: 0, max: 130 }),
	before: scoreArb,
	after: scoreArb,
	side: fc.constantFrom('child' as const, 'ai' as const),
	deciding: fc.boolean()
});

describe('chooseLines', () => {
	it('chooses only lines of the call event and speaker, and keeps the memory it got', () => {
		fc.assert(
			fc.property(
				fc.array(lineArb, { maxLength: 40 }),
				fc.array(callArb, { minLength: 1, maxLength: 15 }),
				fc.integer({ min: 0, max: 0xffffffff }),
				(lines, calls, seed) => {
					const list = aList(lines);
					const random = createRandom(seed);
					let memory = anEmptyMemory();
					for (const call of calls) {
						const given = structuredClone(memory);
						const result = chooseLines(list, call, memory, random);
						expect(memory).toEqual(given);
						if (result.lead) {
							expect(result.lead.event).toBe(call.event);
							expect(result.lead.speaker).toBe('lead');
						}
						if (result.second) {
							expect(result.second.event).toBe(call.event);
							expect(result.second.speaker).toBe('second');
						}
						memory = result.memory;
					}
				}
			)
		);
	});
});
