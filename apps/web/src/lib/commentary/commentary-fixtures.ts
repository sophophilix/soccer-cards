import type { Call, CommentaryLine, CommentaryList, Memory } from './choose.ts';

/** A list holding the given lines. */
export function aList(lines: readonly CommentaryLine[]): CommentaryList {
	return { lines: [...lines] };
}

/** A lead line for one event at one level. */
export function aLead(id: string, event: string, level: string): CommentaryLine {
	return { id, speaker: 'lead', event, level };
}

/** A second line for one event with the given tags. */
export function aSecond(id: string, event: string, tags: [string, ...string[]]): CommentaryLine {
	return {
		id,
		speaker: 'second',
		event,
		tags
	};
}

/** A call that is a calm goal in the 10th minute, the child scoring the first goal. */
export function aCall(overrides: Partial<Call> = {}): Call {
	return {
		event: 'goal',
		minute: 10,
		before: { child: 0, ai: 0 },
		after: { child: 1, ai: 0 },
		side: 'child',
		deciding: false,
		...overrides
	};
}

/** A memory with nothing said. */
export function anEmptyMemory(overrides: Partial<Memory> = {}): Memory {
	return { said: [], misses: { child: 0, ai: 0 }, ...overrides };
}
