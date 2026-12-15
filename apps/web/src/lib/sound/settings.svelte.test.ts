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

test('Buzz is on by default', () => {
	expect(load(new FakeStorage()).buzz).toBe(true);
});

test('the Buzz choice is saved and read back on the next visit', () => {
	const storage = new FakeStorage();
	load(storage).setBuzz(false);

	expect(load(storage).buzz).toBe(false);
});

test('a file saved before Buzz existed reads Buzz as on', () => {
	const storage = new FakeStorage();
	storage.setItem(SOUND_KEY, '{"music":false,"sounds":false}');

	expect(load(storage).buzz).toBe(true);
});

test('changing Music or Sounds keeps the Buzz choice', () => {
	const storage = new FakeStorage();
	load(storage).setBuzz(false);
	const later = load(storage);
	later.setMusic(false);
	later.setSounds(false);

	expect(JSON.parse(storage.getItem(SOUND_KEY) ?? '{}')).toEqual({
		music: false,
		sounds: false,
		buzz: false
	});
});

test('reload reads the cleared choices as on', () => {
	const storage = new FakeStorage();
	const settings = load(storage);
	settings.setBuzz(false);
	storage.removeItem(SOUND_KEY);

	settings.reload();

	expect(settings.buzz).toBe(true);
});

test('unreadable storage leaves Buzz on', () => {
	const settings = createSoundSettings(() => ({
		getItem: (): never => {
			throw new Error('blocked');
		},
		setItem: (): never => {
			throw new Error('blocked');
		}
	}));
	settings.load();

	expect(settings.buzz).toBe(true);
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
	['{"sounds":false}', true, false],
	['{"buzz":"no"}', true, true]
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
