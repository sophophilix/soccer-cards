import { Ajv2020 } from 'ajv/dist/2020.js';
import { expect, it } from 'vitest';
import commentaryExample from '../schemas/v1/examples/commentary.example.json' with { type: 'json' };
import commentarySchema from '../schemas/v1/commentary.schema.json' with { type: 'json' };
import playerSchema from '../schemas/v1/player.schema.json' with { type: 'json' };
import committedCommentaryTypes from './generated/commentary.schema.d.ts?raw';
import { compileSchemaTypes } from './generate-types.ts';
import { SCHEMA_PATHS } from './index.ts';

const ajv = new Ajv2020({ allErrors: true }).addSchema([playerSchema, commentarySchema]);
const [LEAD, SECOND] = commentaryExample.lines;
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
	['accepts', 'a text of 120 characters', lead({ text: 'a'.repeat(120) })],
	['accepts', 'a size of 60000 bytes', lead({ bytes: 60000 })],
	['accepts', 'an MIT program', program({ licenseCode: 'MIT' })],
	['accepts', 'a list of 200 lines', [ID, { ...commentaryExample, lines: Array(200).fill(LEAD) }]],
	['refuses', 'a list of 201 lines', [ID, { ...commentaryExample, lines: Array(201).fill(LEAD) }]],
	['refuses', 'a source on http', program({ sourceUri: 'http://a.example/x' })],
	['refuses', 'a source with userinfo', program({ sourceUri: 'https://a.example@evil.example/x' })],
	['refuses', 'a source that is an IP', program({ sourceUri: 'https://127.0.0.1/' })],
	['refuses', 'a source with an override', program({ sourceUri: 'https://a.example/‮x' })],
	['refuses', 'a source with a zero-width space', program({ sourceUri: 'https://a.example/​x' })],
	['refuses', 'a lead line with tags', lead({ tags: ['any'] })],
	['refuses', 'a lead line with a kind', lead({ kind: 'view' })],
	['refuses', 'a lead line without a level', lead({ level: undefined })],
	['refuses', 'a second line with a level', second({ level: 'calm' })],
	['refuses', 'a second line without tags', second({ tags: undefined })],
	['refuses', 'a second line with an unknown tag', second({ tags: ['red-card'] })],
	['refuses', 'a second line without a kind', second({ kind: undefined })],
	['refuses', 'an unknown event', lead({ event: 'foul' })],
	['refuses', 'a uri with a host', lead({ uri: 'https://a.example/commentary/a.mp3' })],
	['refuses', 'a uri with a parent folder', lead({ uri: 'commentary/../a.mp3' })],
	['refuses', 'a text of 121 characters', lead({ text: 'a'.repeat(121) })],
	['refuses', 'a text with markup', lead({ text: 'What a <b>goal</b>' })],
	['refuses', 'a text with a bidi override', lead({ text: 'What a ‮goal' })],
	['refuses', 'a size of 0 bytes', lead({ bytes: 0 })],
	['refuses', 'a line without a size', lead({ bytes: undefined })],
	['refuses', 'a uri outside the folder', lead({ uri: 'sounds/a.mp3' })],
	['refuses', 'a uri that is not an mp3', lead({ uri: 'commentary/a.wav' })],
	['refuses', 'a size of 60001 bytes', lead({ bytes: 60001 })],
	['refuses', 'a text with a NUL', lead({ text: 'What\u0000 a goal' })],
	['refuses', 'a second line with no tag', second({ tags: [] })],
	['refuses', 'an unknown speaker', lead({ speaker: 'third' })],
	['refuses', 'an unknown level', lead({ level: 'loud' })],
	['refuses', 'an unknown kind', second({ kind: 'joke' })],
	['refuses', 'a list without a credit', [ID, { lines: [] }]],
	['refuses', 'a program with another licence', program({ licenseCode: 'GPL-3.0' })],
	['refuses', 'a program without a title', program({ title: undefined })]
])('%s %s', (verdict, _case, [schema, data]) => {
	expect(ajv.validate(schema, data)).toBe(verdict === 'accepts');
});

it('the generated types match the commentary schema', async () => {
	expect(committedCommentaryTypes).toBe(await compileSchemaTypes(SCHEMA_PATHS.commentary));
});
