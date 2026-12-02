import { createRandom } from '@soccer-cards/game';
import fc from 'fast-check';
import { expect, it } from 'vitest';
import { chooseLines, type Call } from './choose.ts';
import { aLead, aList, anEmptyMemory, aSecond } from './commentary-fixtures.ts';

const EVENTS = ['kickoff', 'goal', 'save', 'wide', 'fulltime', 'pk-goal', 'pk-miss'];
const TAGS = ['any', 'first-goal', 'equaliser', 'late-goal', 'big-lead', 'second-miss'];
const pick = (items: readonly string[]): fc.Arbitrary<string> => fc.constantFrom(...items);

const lineArb = fc
	.tuple(fc.nat(), pick(EVENTS), pick(['calm', 'building', 'huge']), pick(TAGS), fc.boolean())
	.map(([n, event, level, tag, isLead]) =>
		isLead ? aLead(`l${String(n)}`, event, level) : aSecond(`s${String(n)}`, event, tag)
	);
const score = fc.record({ child: fc.nat(6), ai: fc.nat(6) });
const callArb: fc.Arbitrary<Call> = fc.record({
	event: pick(EVENTS),
	minute: fc.integer({ min: 0, max: 130 }),
	before: score,
	after: score,
	side: fc.constantFrom('child', 'ai'),
	deciding: fc.boolean()
});

it('chooses only lines of the call event and speaker, and keeps the memory it got', () => {
	fc.assert(
		fc.property(
			fc.array(lineArb, { maxLength: 40 }),
			fc.array(callArb, { minLength: 1, maxLength: 15 }),
			fc.integer({ min: 0, max: 0xffffffff }),
			(lines, calls, seed) => {
				const random = createRandom(seed);
				let memory = anEmptyMemory();
				for (const call of calls) {
					const given = structuredClone(memory);
					const result = chooseLines(aList(lines), call, memory, random);
					expect(memory).toEqual(given);
					expect(result.lead === undefined || result.lead.speaker === 'lead').toBe(true);
					expect(result.second === undefined || result.second.speaker === 'second').toBe(true);
					for (const line of [result.lead, result.second]) {
						expect(line === undefined || line.event === call.event).toBe(true);
					}
					memory = result.memory;
				}
			}
		)
	);
});
