import type { Call, CommentaryLine, CommentaryList, Memory } from './choose.ts';

export const aList = (lines: readonly CommentaryLine[]): CommentaryList => ({ lines });
export const aLead = (id: string, event: string, level: string): CommentaryLine => ({
	id,
	speaker: 'lead',
	event,
	level
});
export const aSecond = (id: string, event: string, tag: string): CommentaryLine => ({
	id,
	speaker: 'second',
	event,
	tags: [tag]
});
export const aCall = (overrides: Partial<Call> = {}): Call => ({
	event: 'goal',
	minute: 10,
	before: { child: 0, ai: 0 },
	after: { child: 1, ai: 0 },
	side: 'child',
	deciding: false,
	...overrides
});
export const anEmptyMemory = (overrides: Partial<Memory> = {}): Memory => ({
	said: [],
	misses: { child: 0, ai: 0 },
	...overrides
});
