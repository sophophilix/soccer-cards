import { createRandom } from '@soccer-cards/game';
import { describe, expect, it } from 'vitest';
import { chooseLines, type Call, type Memory } from './choose.ts';
import { aCall, aLead, aList, anEmptyMemory, aSecond } from './commentary-fixtures.ts';

const ALWAYS = { chance: () => true, nextInt: (min: number) => min };
const NEVER = { chance: () => false, nextInt: (min: number) => min };
const QUIET = { before: { child: 0, ai: 0 }, after: { child: 0, ai: 0 } };

const ALL_LEVELS = [
	aLead('calm-1', 'goal', 'calm'),
	aLead('building-1', 'goal', 'building'),
	aLead('huge-1', 'goal', 'huge'),
	aLead('save-calm', 'save', 'calm'),
	aLead('save-building', 'save', 'building'),
	aLead('save-huge', 'save', 'huge'),
	aLead('pk-calm', 'pk-goal', 'calm'),
	aLead('pk-building', 'pk-goal', 'building'),
	aLead('pk-huge', 'pk-goal', 'huge'),
	aLead('full-calm', 'fulltime', 'calm'),
	aLead('full-building', 'fulltime', 'building'),
	aLead('full-huge', 'fulltime', 'huge')
];
const LIST = aList(ALL_LEVELS);

function lead(call: Call, list = LIST): string | undefined {
	return chooseLines(list, call, anEmptyMemory(), NEVER).lead?.id;
}

describe('chooseLines level', () => {
	it.each([
		[
			'a save in minute 80 one goal apart',
			aCall({ event: 'save', minute: 80, before: { child: 1, ai: 0 }, after: { child: 1, ai: 0 } }),
			'save-huge'
		],
		[
			'a goal in minute 85 one goal apart',
			aCall({ minute: 85, before: { child: 1, ai: 1 }, after: { child: 2, ai: 1 } }),
			'huge-1'
		],
		[
			'a goal that levels in minute 70',
			aCall({ minute: 70, side: 'ai', before: { child: 2, ai: 1 }, after: { child: 2, ai: 2 } }),
			'huge-1'
		],
		[
			'a goal that puts a side ahead in minute 70',
			aCall({ minute: 70, before: { child: 0, ai: 0 }, after: { child: 1, ai: 0 } }),
			'huge-1'
		],
		['the deciding kick', aCall({ event: 'pk-goal', minute: 120, deciding: true }), 'pk-huge'],
		[
			'full time when the child won',
			aCall({
				event: 'fulltime',
				minute: 90,
				before: { child: 2, ai: 0 },
				after: { child: 2, ai: 0 }
			}),
			'full-huge'
		]
	])('is huge for %s', (_name, call, id) => {
		expect(lead(call)).toBe(id);
	});

	it.each([
		[
			'a save from minute 45 one goal apart',
			aCall({ event: 'save', minute: 45, before: { child: 1, ai: 0 }, after: { child: 1, ai: 0 } }),
			'save-building'
		],
		['a kick that is not deciding', aCall({ event: 'pk-goal', minute: 120 }), 'pk-building'],
		[
			'full time when level',
			aCall({
				event: 'fulltime',
				minute: 90,
				before: { child: 1, ai: 1 },
				after: { child: 1, ai: 1 }
			}),
			'full-building'
		]
	])('is building for %s', (_name, call, id) => {
		expect(lead(call)).toBe(id);
	});

	it.each([
		['a goal in minute 10', aCall(), 'calm-1'],
		[
			'a save in minute 60 with the sides 2 apart',
			aCall({ event: 'save', minute: 60, before: { child: 2, ai: 0 }, after: { child: 2, ai: 0 } }),
			'save-calm'
		],
		[
			'a goal in minute 75 that leaves the child 3 ahead',
			aCall({ minute: 75, before: { child: 2, ai: 0 }, after: { child: 3, ai: 0 } }),
			'calm-1'
		]
	])('is calm for %s', (_name, call, id) => {
		expect(lead(call)).toBe(id);
	});

	it('falls to the next level down when the level has no line', () => {
		const list = aList([aLead('a', 'goal', 'calm'), aLead('b', 'goal', 'building')]);
		expect(lead(aCall({ minute: 85 }), list)).toBe('b');
	});

	it('falls to the next level up when nothing is below', () => {
		const list = aList([aLead('only-huge', 'goal', 'huge')]);
		expect(lead(aCall(), list)).toBe('only-huge');
	});

	it('uses the only line of an event with lines at one level', () => {
		const list = aList([aLead('k', 'kickoff', 'calm')]);
		expect(lead(aCall({ event: 'kickoff', minute: 0, ...QUIET }), list)).toBe('k');
	});

	it('returns no line for an empty list', () => {
		const result = chooseLines(aList([]), aCall(), anEmptyMemory(), NEVER);
		expect(result.lead).toBeUndefined();
		expect(result.second).toBeUndefined();
	});

	it('returns no line for an event with no lines', () => {
		expect(lead(aCall({ event: 'wide' }))).toBeUndefined();
	});
});

describe('chooseLines second commentator', () => {
	const SECONDS = [
		aSecond('any-1', 'goal', ['any']),
		aSecond('eq-1', 'goal', ['equaliser']),
		aSecond('late-1', 'goal', ['late-goal']),
		aSecond('first-1', 'goal', ['first-goal']),
		aSecond('big-1', 'goal', ['big-lead']),
		aSecond('miss2-1', 'save', ['second-miss']),
		aSecond('save-any', 'save', ['any'])
	];
	const list = aList([...ALL_LEVELS, ...SECONDS]);
	const second = (call: Call, memory: Memory = anEmptyMemory(), l = list): string | undefined =>
		chooseLines(l, call, memory, NEVER).second?.id;
	const aSave = (): Call => aCall({ event: 'save', ...QUIET });

	it('answers every goal even when chance says no', () => {
		expect(second(aCall())).toBeDefined();
	});

	it('answers every full time', () => {
		const l = aList([aSecond('f', 'fulltime', ['any'])]);
		expect(second(aCall({ event: 'fulltime', minute: 90 }), anEmptyMemory(), l)).toBe('f');
	});

	it('says nothing on another call when chance says no', () => {
		expect(second(aSave())).toBeUndefined();
	});

	it('speaks on another call when chance says yes', () => {
		const result = chooseLines(list, aSave(), anEmptyMemory(), ALWAYS);
		expect(result.second?.event).toBe('save');
	});

	it('speaks on about one other call in three', () => {
		const random = createRandom(7);
		const runs = 3000;
		let spoken = 0;
		for (let i = 0; i < runs; i += 1) {
			if (chooseLines(list, aSave(), anEmptyMemory(), random).second) spoken += 1;
		}
		expect(spoken / runs).toBeGreaterThan(0.29);
		expect(spoken / runs).toBeLessThan(0.38);
	});

	it('prefers equaliser over late-goal', () => {
		const call = aCall({
			minute: 85,
			side: 'ai',
			before: { child: 1, ai: 0 },
			after: { child: 1, ai: 1 }
		});
		expect(second(call)).toBe('eq-1');
	});

	it('still uses equaliser when the AI levels the match', () => {
		const call = aCall({
			minute: 30,
			side: 'ai',
			before: { child: 1, ai: 0 },
			after: { child: 1, ai: 1 }
		});
		expect(second(call)).toBe('eq-1');
	});

	it('uses late-goal from minute 80', () => {
		const call = aCall({ minute: 80, before: { child: 1, ai: 0 }, after: { child: 2, ai: 0 } });
		expect(second(call)).toBe('late-1');
	});

	it('uses first-goal for the first goal of the match', () => {
		expect(second(aCall())).toBe('first-1');
	});

	it('uses second-miss when the same side misses twice in a row', () => {
		const memory = anEmptyMemory({ misses: { child: 1, ai: 0 } });
		expect(chooseLines(list, aSave(), memory, ALWAYS).second?.id).toBe('miss2-1');
	});

	it('falls to any on the first miss', () => {
		const result = chooseLines(list, aSave(), anEmptyMemory(), ALWAYS);
		expect(result.second?.id).toBe('save-any');
	});

	it('uses big-lead when the child leads by 3 or more', () => {
		const call = aCall({ minute: 50, before: { child: 3, ai: 1 }, after: { child: 4, ai: 1 } });
		expect(second(call)).toBe('big-1');
	});

	it('never uses big-lead when the AI leads', () => {
		const call = aCall({
			minute: 50,
			side: 'ai',
			before: { child: 1, ai: 3 },
			after: { child: 1, ai: 4 }
		});
		expect(second(call)).toBe('any-1');
	});

	it('falls back to any when a tag with one line was just said', () => {
		const call = aCall({ minute: 50, before: { child: 3, ai: 1 }, after: { child: 4, ai: 1 } });
		const first = chooseLines(list, call, anEmptyMemory(), NEVER);
		expect(first.second?.id).toBe('big-1');
		expect(chooseLines(list, call, first.memory, NEVER).second?.id).toBe('any-1');
	});

	it('counts the misses of each side apart and a goal resets the run', () => {
		const miss = aCall({ event: 'wide', side: 'ai', ...QUIET });
		const one = chooseLines(list, miss, anEmptyMemory(), NEVER).memory;
		expect(one.misses).toEqual({ child: 0, ai: 1 });
		const goal = chooseLines(list, aCall({ side: 'ai', after: { child: 0, ai: 1 } }), one, NEVER);
		expect(goal.memory.misses).toEqual({ child: 0, ai: 0 });
	});
});

describe('chooseLines repeats', () => {
	const lines = Array.from({ length: 8 }, (_v, i) => aLead(`g${String(i)}`, 'goal', 'calm'));
	const list = aList(lines);

	it('does not repeat a clip until 6 others have been said', () => {
		let memory = anEmptyMemory();
		const ids: string[] = [];
		for (let i = 0; i < 20; i += 1) {
			const result = chooseLines(list, aCall(), memory, createRandom(i));
			memory = result.memory;
			ids.push(result.lead?.id ?? 'none');
		}
		const windows = ids.slice(0, ids.length - 6).map((_id, i) => new Set(ids.slice(i, i + 7)).size);
		expect(windows).toEqual(windows.map(() => 7));
	});

	it('picks the one said longest ago when every line was said lately', () => {
		const small = aList(lines.slice(0, 3));
		const memory = anEmptyMemory({ said: ['g2', 'g0', 'g1'] });
		expect(chooseLines(small, aCall(), memory, NEVER).lead?.id).toBe('g2');
	});
});

describe('chooseLines memory', () => {
	it('returns new memory and leaves the one it got unchanged', () => {
		const memory = anEmptyMemory({ said: ['x'] });
		const result = chooseLines(LIST, aCall(), memory, NEVER);
		expect(memory).toEqual({ said: ['x'], misses: { child: 0, ai: 0 } });
		expect(result.memory.said).toContain(result.lead?.id);
	});

	it('copes with minutes past 90 and a 0-0 full time', () => {
		const call = aCall({ event: 'fulltime', minute: 97, ...QUIET });
		expect(lead(call)).toBe('full-building');
	});
});
