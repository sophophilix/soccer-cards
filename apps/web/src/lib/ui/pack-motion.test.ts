import { gsap } from 'gsap';
import { afterEach, expect, test, vi } from 'vitest';
import { chargePack, relaxPack, tearPack } from './pack-motion.ts';

// This file runs in Node, where there is no window and so no motion to play. The tests that
// play the motion need a browser, so they sit in motion.test.ts, which runs in one.

afterEach(() => {
	vi.restoreAllMocks();
});

test('a pack tears at once when there is no window to ask', async () => {
	const timeline = vi.spyOn(gsap, 'timeline');

	await tearPack({} as HTMLElement);

	expect(timeline).not.toHaveBeenCalled();
});

test('a pack does not charge or relax when there is no window to ask', () => {
	const to = vi.spyOn(gsap, 'to');

	chargePack({} as HTMLElement);
	relaxPack({} as HTMLElement);

	expect(to).not.toHaveBeenCalled();
});
