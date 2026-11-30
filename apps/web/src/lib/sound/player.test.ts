import { afterEach, expect, test, vi } from 'vitest';
import { getSoundPlayer, makeContext, resetSoundPlayer } from './player.ts';

afterEach(() => {
	resetSoundPlayer();
	vi.unstubAllGlobals();
});

test('importing the player touches no window or document', async () => {
	const touched: string[] = [];
	vi.stubGlobal('window', undefined);
	vi.stubGlobal('document', undefined);
	for (const name of ['window', 'document']) {
		Object.defineProperty(globalThis, name, {
			configurable: true,
			get() {
				// Svelte's own runtime checks `document` at import. Only our modules count.
				const caller = (new Error().stack ?? '').split('\n')[2] ?? '';
				if (!caller.includes('/node_modules/')) touched.push(name);
				return undefined;
			}
		});
	}
	vi.resetModules();

	await import('./player.ts');

	expect(touched).toEqual([]);
});

test('the player is made on first use and is one instance', () => {
	vi.stubGlobal('window', new EventTarget());
	vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
	const first = getSoundPlayer();
	const second = getSoundPlayer();

	expect(second).toBe(first);
});

test('makes a context from the standard AudioContext', () => {
	const Standard = vi.fn();
	vi.stubGlobal('window', { AudioContext: Standard });

	expect(makeContext()).toBeInstanceOf(Standard);
});

test('falls back to webkitAudioContext', () => {
	const Webkit = vi.fn();
	vi.stubGlobal('window', { webkitAudioContext: Webkit });

	expect(makeContext()).toBeInstanceOf(Webkit);
});

test('the player fetches the sound list from a relative /api/v1/ path', async () => {
	const requests: string[] = [];
	vi.stubGlobal('fetch', (path: string) => {
		requests.push(path);
		return Promise.reject(new Error('offline'));
	});
	vi.stubGlobal(
		'window',
		Object.assign(new EventTarget(), {
			AudioContext: class {
				state = 'running';
				resume = () => Promise.resolve();
				decodeAudioData = () => Promise.reject(new Error('unused'));
			}
		})
	);
	vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
	getSoundPlayer().listen();

	window.dispatchEvent(new Event('pointerdown'));
	await Promise.resolve();

	expect(requests).toEqual(['/api/v1/sounds.json']);
});

test('makes no context where there is no Web Audio', () => {
	vi.stubGlobal('window', {});

	expect(makeContext()).toBeUndefined();
});
