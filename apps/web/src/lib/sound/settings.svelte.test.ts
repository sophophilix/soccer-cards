import { expect, test } from 'vitest';
import { STATE_KEY, clearPlayerStorage } from '../state/player-store.ts';
import { SOUND_KEY, createSoundSettings } from './settings.svelte.ts';

class FakeStorage {
	readonly items = new Map<string, string>();
	get length(): number {
		return this.items.size;
	}
	key = (index: number): string | null => [...this.items.keys()][index] ?? null;
	getItem = (key: string): string | null => this.items.get(key) ?? null;
	setItem = (key: string, value: string): void => {
		this.items.set(key, value);
	};
	removeItem = (key: string): void => {
		this.items.delete(key);
	};
}

function load(storage: FakeStorage) {
	const settings = createSoundSettings(() => storage);
	settings.load();
	return settings;
}

test('both switches are on by default', () => {
	const settings = load(new FakeStorage());

	expect([settings.music, settings.sounds]).toEqual([true, true]);
});

test('the sound key sits under the player state prefix', () => {
	expect(SOUND_KEY).toBe(`${STATE_KEY}:sound`);
});

test('the choices are saved and read back on the next visit', () => {
	const storage = new FakeStorage();
	const first = load(storage);
	first.setMusic(false);
	first.setSounds(false);

	const next = load(storage);

	expect([next.music, next.sounds]).toEqual([false, false]);
});

test('turning a switch back on is saved too', () => {
	const storage = new FakeStorage();
	const first = load(storage);
	first.setSounds(false);
	first.setSounds(true);

	expect(load(storage).sounds).toBe(true);
});

test('the saved game state is not touched', () => {
	const storage = new FakeStorage();
	storage.setItem(STATE_KEY, '{"version":1}');

	load(storage).setMusic(false);

	expect(storage.getItem(STATE_KEY)).toBe('{"version":1}');
});

for (const [stored, music, sounds] of [
	['not json', true, true],
	['{"music":"no","sounds":1}', true, true],
	['[]', true, true],
	['null', true, true],
	['{"music":false}', false, true],
	['{"sounds":false}', true, false]
] as const) {
	test(`stored ${stored} reads as music ${String(music)} and sounds ${String(sounds)}`, () => {
		const storage = new FakeStorage();
		storage.setItem(SOUND_KEY, stored);

		const settings = load(storage);

		expect([settings.music, settings.sounds]).toEqual([music, sounds]);
	});
}

test('the switches still work when storage throws', () => {
	const throwing = {
		getItem: (): never => {
			throw new Error('blocked');
		},
		setItem: (): never => {
			throw new Error('blocked');
		}
	};
	const settings = createSoundSettings(() => throwing);

	settings.load();
	settings.setSounds(false);

	expect(settings.sounds).toBe(false);
});

test('the switches work with no storage at all', () => {
	const settings = createSoundSettings(() => undefined);

	settings.load();
	settings.setMusic(false);

	expect(settings.music).toBe(false);
});

test('Start again removes the sound choices', () => {
	const storage = new FakeStorage();
	load(storage).setMusic(false);

	clearPlayerStorage(() => storage);

	expect(storage.getItem(SOUND_KEY)).toBeNull();
});
