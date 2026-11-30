import { Ajv2020 } from 'ajv/dist/2020.js';
import { expect, it } from 'vitest';
import indexExample from '../schemas/v1/examples/index.example.json' with { type: 'json' };
import soundsExample from '../schemas/v1/examples/sounds.example.json' with { type: 'json' };
import indexSchema from '../schemas/v1/index.schema.json' with { type: 'json' };
import playerSchema from '../schemas/v1/player.schema.json' with { type: 'json' };
import soundsSchema from '../schemas/v1/sounds.schema.json' with { type: 'json' };
import committedSoundsTypes from './generated/sounds.schema.d.ts?raw';
import { compileSchemaTypes } from './generate-types.ts';
import { SCHEMA_PATHS, type SoundList } from './index.ts';

const ajv = new Ajv2020({ allErrors: true }).addSchema([playerSchema, indexSchema, soundsSchema]);
const SOUND = (soundsExample satisfies SoundList).sounds[0];
const OUTSIDE = 'https://a.example/crowd.mp3';
/** A list of one copy of the invented sound, changed by the overrides. */
const sounds = (overrides: object, attribution: object = {}): readonly [string, object] => [
	'sounds.schema.json',
	{ sounds: [{ ...SOUND, attribution: { ...SOUND?.attribution, ...attribution }, ...overrides }] }
];

it.each([
	['accepts', 'the invented sounds', sounds({})],
	['accepts', 'a fixed role', sounds({ role: 'music-match' })],
	['accepts', 'a line role', sounds({ role: 'line-kick-off-2' })],
	['accepts', 'a size of 2,000,000 bytes', sounds({ bytes: 2000000 })],
	['accepts', 'a CC0 sound', sounds({}, { licenseCode: 'CC0-1.0' })],
	['accepts', 'a public domain sound', sounds({}, { licenseCode: 'CC-PDM-1.0' })],
	['accepts', 'a CC BY 3.0 sound', sounds({}, { licenseCode: 'CC-BY-3.0' })],
	['refuses', 'a role with an uppercase letter', sounds({ role: 'Crowd' })],
	['refuses', 'a role with a space', sounds({ role: 'goal roar' })],
	['refuses', 'an unknown role', sounds({ role: 'applause' })],
	['refuses', 'a line role without a slug', sounds({ role: 'line-' })],
	['refuses', 'a line role with an uppercase slug', sounds({ role: 'line-Goal' })],
	['refuses', 'a sound on another host', sounds({ uri: OUTSIDE })],
	['refuses', 'a sound outside the sounds folder', sounds({ uri: 'photos/crowd.mp3' })],
	['refuses', 'a sound in a parent folder', sounds({ uri: 'sounds/../crowd.mp3' })],
	['refuses', 'a sound that is not an mp3', sounds({ uri: 'sounds/crowd.wav' })],
	['refuses', 'a size of 0 bytes', sounds({ bytes: 0 })],
	['refuses', 'a size over 2,000,000 bytes', sounds({ bytes: 2000001 })],
	['refuses', 'a size of 1.5 bytes', sounds({ bytes: 1.5 })],
	['refuses', 'a sound without a size', sounds({ bytes: undefined })],
	['refuses', 'a share-alike licence', sounds({}, { licenseCode: 'CC-BY-SA-4.0' })],
	['refuses', 'a licence that is not Creative Commons', sounds({}, { licenseCode: 'MIT' })],
	['refuses', 'an author with markup', sounds({}, { author: '<b>A</b>' })],
	['refuses', 'a source on another host', sounds({}, { sourceUri: OUTSIDE })],
	['refuses', 'a sound without a credit', sounds({ attribution: undefined })],
	['accepts', 'a plain note on the changes', sounds({}, { changes: 'Cut to a 25-second loop' })],
	['accepts', 'a note of 200 characters', sounds({}, { changes: 'a'.repeat(200) })],
	['accepts', 'a note of one character', sounds({}, { changes: 'a' })],
	['refuses', 'an empty note', sounds({}, { changes: '' })],
	['refuses', 'a note of only spaces', sounds({}, { changes: '   ' })],
	['refuses', 'a note of 201 characters', sounds({}, { changes: 'a'.repeat(201) })],
	['refuses', 'a note with markup', sounds({}, { changes: 'Cut <b>short</b>' })],
	['refuses', 'a note with a line feed', sounds({}, { changes: 'Cut\nshort' })],
	['refuses', 'a note with a bidi override', sounds({}, { changes: 'Cut \u202eshort' })],
	['refuses', 'a note with a tab', sounds({}, { changes: 'Cut\tshort' })],
	['refuses', 'a note with a NUL', sounds({}, { changes: 'Cut\u0000short' })],
	['refuses', 'a note with a line separator', sounds({}, { changes: 'Cut\u2028short' })],
	['refuses', 'a note that is not text', sounds({}, { changes: 25 })]
])('%s %s', (verdict, _case, [schema, data]) => {
	expect(ajv.validate(schema, data)).toBe(verdict === 'accepts');
});

it('lists a sound with a note on its changes in the example', () => {
	const noted = soundsExample.sounds.filter(({ attribution }) => 'changes' in attribution);
	expect(noted).toHaveLength(1);
});

it('leaves the check for two sounds with one uri to the pipeline (T-0232)', () => {
	const twice = { sounds: [SOUND, SOUND] };
	expect(ajv.validate('sounds.schema.json', twice)).toBe(true);
});

it('lists the sounds file in the index', () => {
	const entry = indexExample.collections.find(({ collectionId }) => collectionId === 'sounds');
	expect(entry).toMatchObject({ uri: 'sounds.json', schemaId: 'sounds.schema.json' });
	expect(ajv.validate('index.schema.json', indexExample)).toBe(true);
});

it('exports the sounds schema path', () => {
	expect(SCHEMA_PATHS.sounds).toBe('schemas/v1/sounds.schema.json');
});

it('the generated types match the sounds schema', async () => {
	expect(committedSoundsTypes).toBe(await compileSchemaTypes(SCHEMA_PATHS.sounds));
});
