import { createRandom } from '@soccer-cards/game';
import { describe, expect, it } from 'vitest';
import { chooseLines, type Call, type Memory } from './choose.ts';
import { aCall, aLead, aList, anEmptyMemory, aSecond } from './commentary-fixtures.ts';

const ALWAYS = { chance: () => true, nextInt: (min: number) => min };
const NEVER = { chance: () => false, nextInt: (min: number) => min };
const s = (child: number, ai: number): { child: number; ai: number } => ({ child, ai });
const still = (
	event: string,
	minute: number,
	child: number,
	ai: number,
	rest: Partial<Call> = {}
): Call => aCall({ event, minute, before: s(child, ai), after: s(child, ai), ...rest });

const EVENTS = ['goal', 'save', 'pk-goal', 'fulltime'];
const LIST = aList(
	EVENTS.flatMap((e) => ['calm', 'building', 'huge'].map((l) => aLead(`${e}-${l}`, e, l)))
);
const leadOf = (call: Call, list = LIST): string | undefined =>
	chooseLines(list, call, anEmptyMemory(), NEVER).lead?.id;

describe('chooseLines level', () => {
	it.each([
		['save 80 close', still('save', 80, 1, 0), 'save-huge'],
		['goal 85 close', aCall({ minute: 85, before: s(1, 1), after: s(2, 1) }), 'goal-huge'],
		[
			'goal 70 levels',
			aCall({ minute: 70, side: 'ai', before: s(2, 1), after: s(2, 2) }),
			'goal-huge'
		],
		['goal 70 puts ahead', aCall({ minute: 70 }), 'goal-huge'],
		['deciding kick', aCall({ event: 'pk-goal', minute: 120, deciding: true }), 'pk-goal-huge'],
		['full time won', still('fulltime', 90, 2, 0), 'fulltime-huge'],
		['save 45 close', still('save', 45, 1, 0), 'save-building'],
		['kick not deciding', aCall({ event: 'pk-goal', minute: 120 }), 'pk-goal-building'],
		['full time level', still('fulltime', 90, 1, 1), 'fulltime-building'],
		['goal 10', aCall(), 'goal-calm'],
		['save 60 two apart', still('save', 60, 2, 0), 'save-calm'],
		['goal 75 three ahead', aCall({ minute: 75, before: s(2, 0), after: s(3, 0) }), 'goal-calm'],
		['full time 0-0 in minute 97', still('fulltime', 97, 0, 0), 'fulltime-building']
	])('picks the line for %s', (_name, call, id) => {
		expect(leadOf(call)).toBe(id);
	});

	it.each([
		['down a level', [aLead('a', 'goal', 'calm'), aLead('b', 'goal', 'building')], 85, 'b'],
		['up a level', [aLead('h', 'goal', 'huge')], 10, 'h']
	])('falls back %s when the level has no line', (_name, lines, minute, id) => {
		expect(leadOf(aCall({ minute }), aList(lines))).toBe(id);
	});

	it('returns no line for an empty list or an event with no lines', () => {
		const empty = chooseLines(aList([]), aCall(), anEmptyMemory(), NEVER);
		expect([empty.lead, empty.second]).toEqual([undefined, undefined]);
		expect(leadOf(aCall({ event: 'wide' }))).toBeUndefined();
	});
});

describe('chooseLines second commentator', () => {
	const TAGS = ['any', 'equaliser', 'late-goal', 'first-goal', 'big-lead'];
	const list = aList([
		...LIST.lines,
		...TAGS.map((t) => aSecond(t, 'goal', t)),
		aSecond('miss2', 'save', 'second-miss'),
		aSecond('save-any', 'save', 'any'),
		aSecond('full-any', 'fulltime', 'any')
	]);
	const secondOf = (
		call: Call,
		memory: Memory = anEmptyMemory(),
		random = NEVER
	): string | undefined => chooseLines(list, call, memory, random).second?.id;
	const aSave = still('save', 10, 0, 0);

	it.each([
		[
			'equaliser over late-goal',
			aCall({ minute: 85, before: s(1, 0), after: s(1, 1) }),
			'equaliser'
		],
		[
			'equaliser when the AI levels',
			aCall({ side: 'ai', before: s(1, 0), after: s(1, 1) }),
			'equaliser'
		],
		[
			'late-goal from minute 80',
			aCall({ minute: 80, before: s(1, 0), after: s(2, 0) }),
			'late-goal'
		],
		['first-goal', aCall(), 'first-goal'],
		['big-lead for the child', aCall({ minute: 50, before: s(3, 1), after: s(4, 1) }), 'big-lead'],
		[
			'any, never big-lead, when the AI leads',
			aCall({ side: 'ai', before: s(1, 3), after: s(1, 4) }),
			'any'
		]
	])('uses %s', (_name, call, tag) => {
		expect(secondOf(call)).toBe(tag);
	});

	it('answers every goal and full time even when chance says no', () => {
		expect(secondOf(aCall())).toBeDefined();
		expect(secondOf(still('fulltime', 90, 1, 0))).toBe('full-any');
	});

	it('says nothing on another call when chance says no, and speaks when it says yes', () => {
		expect(secondOf(aSave)).toBeUndefined();
		expect(secondOf(aSave, anEmptyMemory(), ALWAYS)).toBe('save-any');
	});

	it('speaks on about one other call in three', () => {
		const random = createRandom(7);
		const runs = Array.from({ length: 3000 }, () =>
			chooseLines(list, aSave, anEmptyMemory(), random)
		);
		const spoken = runs.filter((run) => run.second).length;
		expect(spoken / 3000).toBeGreaterThan(0.29);
		expect(spoken / 3000).toBeLessThan(0.38);
	});

	it('uses second-miss on the second miss of a side in a row', () => {
		const memory = anEmptyMemory({ misses: s(1, 0) });
		expect(secondOf(aSave, memory, ALWAYS)).toBe('miss2');
	});

	it('counts the misses of each side apart, and a goal resets the run', () => {
		const miss = still('wide', 10, 0, 0, { side: 'ai' });
		const one = chooseLines(list, miss, anEmptyMemory(), NEVER).memory;
		expect(one.misses).toEqual(s(0, 1));
		expect(chooseLines(list, aCall({ side: 'ai' }), one, NEVER).memory.misses).toEqual(s(0, 0));
	});

	it('falls back to any when a tag with one line was just said', () => {
		const call = aCall({ minute: 50, before: s(3, 1), after: s(4, 1) });
		const first = chooseLines(list, call, anEmptyMemory(), NEVER);
		expect(first.second?.id).toBe('big-lead');
		expect(secondOf(call, first.memory)).toBe('any');
	});
});

describe('chooseLines repeats and memory', () => {
	const lines = Array.from({ length: 8 }, (_v, i) => aLead(`g${String(i)}`, 'goal', 'calm'));

	it('does not repeat a clip until 6 others have been said', () => {
		let memory = anEmptyMemory();
		const ids = Array.from({ length: 20 }, (_v, i) => {
			const result = chooseLines(aList(lines), aCall(), memory, createRandom(i));
			memory = result.memory;
			return result.lead?.id;
		});
		const windows = ids.slice(0, 14).map((_id, i) => new Set(ids.slice(i, i + 7)).size);
		expect(windows).toEqual(Array<number>(14).fill(7));
	});

	it('picks the one said longest ago when every line was said lately', () => {
		const memory = anEmptyMemory({ said: ['g2', 'g0', 'g1'] });
		expect(chooseLines(aList(lines.slice(0, 3)), aCall(), memory, NEVER).lead?.id).toBe('g2');
	});

	it('returns new memory and leaves the one it got unchanged', () => {
		const memory = anEmptyMemory({ said: ['x'] });
		const result = chooseLines(LIST, aCall(), memory, NEVER);
		expect(memory).toEqual({ said: ['x'], misses: s(0, 0) });
		expect(result.memory.said).toEqual(['x', 'goal-calm']);
	});
});
