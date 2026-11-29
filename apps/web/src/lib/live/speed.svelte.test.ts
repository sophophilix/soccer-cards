import { expect, test } from 'vitest';
import { STATE_KEY } from '../state/player-store.ts';
import { SLOW_SCALE, SPEED_KEY, createSpeed } from './speed.svelte.ts';

function aStorage() {
	const items = new Map<string, string>();
	return {
		items,
		getItem: (key: string): string | null => items.get(key) ?? null,
		setItem: (key: string, value: string): void => {
			items.set(key, value);
		}
	};
}

function load(storage: ReturnType<typeof aStorage>) {
	const speed = createSpeed(() => storage);
	speed.load();
	return speed;
}

test('Slow, at 60 per cent, is the first setting a child sees', () => {
	const speed = load(aStorage());

	expect([speed.value, speed.scale, SLOW_SCALE]).toEqual(['slow', 0.6, 0.6]);
});

test('Normal runs at full speed, is kept, and sits under the player state prefix', () => {
	const storage = aStorage();
	load(storage).set('normal');
	const next = load(storage);

	expect([next.value, next.scale, SPEED_KEY]).toEqual(['normal', 1, `${STATE_KEY}:speed`]);
});

test.each(['"fast"', '"normal"', '7', 'null', '{}', ''])(
	'a stored %j falls back to Slow',
	(stored) => {
		const storage = aStorage();
		storage.setItem(SPEED_KEY, stored);

		expect(load(storage).value).toBe('slow');
	}
);

test('storage that throws still lets the speed change for the session', () => {
	const throwing = {
		getItem: (): never => {
			throw new Error('blocked');
		},
		setItem: (): never => {
			throw new Error('blocked');
		}
	};
	const speed = createSpeed(() => throwing);
	speed.load();
	speed.set('normal');

	expect([speed.value, createSpeed(() => undefined).value]).toEqual(['normal', 'slow']);
});
