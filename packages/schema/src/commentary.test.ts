import { Ajv2020 } from 'ajv/dist/2020.js';
import { expect, it } from 'vitest';
import commentaryExample from '../schemas/v1/examples/commentary.example.json' with { type: 'json' };
import commentarySchema from '../schemas/v1/commentary.schema.json' with { type: 'json' };
import committedCommentaryTypes from './generated/commentary.schema.d.ts?raw';
import { compileSchemaTypes } from './generate-types.ts';
import { SCHEMA_PATHS, type CommentaryList } from './index.ts';

const ajv = new Ajv2020({ allErrors: true }).addSchema([commentarySchema]);
const [LEAD, SECOND] = (commentaryExample satisfies CommentaryList).lines;
const PROGRAM = commentaryExample.credit.programs[0];
const ID = 'commentary.schema.json';
/** A list of one copy of a line, changed by the overrides. */
const line = (base: object | undefined, overrides: object): readonly [string, object] => [
	ID,
	{ ...commentaryExample, lines: [{ ...base, ...overrides }] }
];
const lead = (overrides: object = {}): readonly [string, object] => line(LEAD, overrides);
const second = (overrides: object = {}): readonly [string, object] => line(SECOND, overrides);
const program = (overrides: object): readonly [string, object] => [
	ID,
	{
		...commentaryExample,
		credit: { ...commentaryExample.credit, programs: [{ ...PROGRAM, ...overrides }] }
	}
];

it.each([
	['accepts', 'the invented list', [ID, commentaryExample]],
	['accepts', 'an empty list of lines', [ID, { ...commentaryExample, lines: [] }]],
	['accepts', 'a lead line at the huge level', lead({ level: 'huge' })],
	['accepts', 'a second line as a view', second({ kind: 'view' })],
	['accepts', 'a second line with two tags', second({ tags: ['any', 'late-goal'] })],
	['accepts', 'a text of 120 characters', lead({ text: 'a'.repeat(120) })],
	['accepts', 'a size of 60000 bytes', lead({ bytes: 60000 })],
	['accepts', 'an MIT program', program({ licenseCode: 'MIT' })],
	['refuses', 'a lead line with tags', lead({ tags: ['any'] })],
	['refuses', 'a lead line with a kind', lead({ kind: 'view' })],
	['refuses', 'a lead line without a level', lead({ level: undefined })],
	['refuses', 'a lead line with an unknown level', lead({ level: 'loud' })],
	['refuses', 'a second line with a level', second({ level: 'calm' })],
	['refuses', 'a second line without tags', second({ tags: undefined })],
	['refuses', 'a second line with no tag', second({ tags: [] })],
	['refuses', 'a second line with an unknown tag', second({ tags: ['red-card'] })],
	['refuses', 'a second line without a kind', second({ kind: undefined })],
	['refuses', 'a second line with an unknown kind', second({ kind: 'joke' })],
	['refuses', 'an unknown speaker', lead({ speaker: 'third' })],
	['refuses', 'an unknown event', lead({ event: 'foul' })],
	['refuses', 'an id with an uppercase letter', lead({ id: 'Goal-1' })],
	['refuses', 'a uri with a host', lead({ uri: 'https://a.example/commentary/a.mp3' })],
	['refuses', 'a uri with a parent folder', lead({ uri: 'commentary/../a.mp3' })],
	['refuses', 'a uri outside the folder', lead({ uri: 'sounds/a.mp3' })],
	['refuses', 'a uri that is not an mp3', lead({ uri: 'commentary/a.wav' })],
	['refuses', 'a text of 121 characters', lead({ text: 'a'.repeat(121) })],
	['refuses', 'an empty text', lead({ text: '' })],
	['refuses', 'a text with markup', lead({ text: 'What a <b>goal</b>' })],
	['refuses', 'a text with a line feed', lead({ text: 'What a\ngoal' })],
	['refuses', 'a text with a bidi override', lead({ text: 'What a ‮goal' })],
	['refuses', 'a text with a NUL', lead({ text: 'What\u0000 a goal' })],
	['refuses', 'a size of 0 bytes', lead({ bytes: 0 })],
	['refuses', 'a size of 60001 bytes', lead({ bytes: 60001 })],
	['refuses', 'a line without a size', lead({ bytes: undefined })],
	['refuses', 'a list without a credit', [ID, { lines: [] }]],
	['refuses', 'a list of 201 lines', [ID, { ...commentaryExample, lines: Array(201).fill(LEAD) }]],
	['refuses', 'a program with another licence', program({ licenseCode: 'GPL-3.0' })],
	['refuses', 'a program on a plain http address', program({ sourceUri: 'http://a.example/x' })],
	['refuses', 'a program without a name', program({ name: undefined })]
])('%s %s', (verdict, _case, [schema, data]) => {
	expect(ajv.validate(schema, data)).toBe(verdict === 'accepts');
});

it('lists one lead line and one second line in the example', () => {
	expect(commentaryExample.lines.map(({ speaker }) => speaker)).toEqual(['lead', 'second']);
});

it('exports the commentary schema path', () => {
	expect(SCHEMA_PATHS.commentary).toBe('schemas/v1/commentary.schema.json');
});

it('the generated types match the commentary schema', async () => {
	expect(committedCommentaryTypes).toBe(await compileSchemaTypes(SCHEMA_PATHS.commentary));
});
