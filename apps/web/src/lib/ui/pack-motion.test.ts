import { gsap } from 'gsap';
import { afterEach, expect, test, vi } from 'vitest';
import { chargePack, relaxPack, tearPack } from './pack-motion.ts';

afterEach(() => {
	vi.restoreAllMocks();
	gsap.globalTimeline.clear();
});

/** Stubs the player's motion setting. */
function askForReducedMotion(reduce: boolean): void {
	vi.spyOn(window, 'matchMedia').mockImplementation(
		(query) => ({ matches: reduce, media: query }) as MediaQueryList
	);
}

function aPack(): HTMLElement {
	const pack = document.createElement('div');
	pack.innerHTML = '<span class="strip"></span><span class="seam"></span>';
	document.body.append(pack);
	return pack;
}

test('a pack tears at once with reduced motion', async () => {
	askForReducedMotion(true);
	const timeline = vi.spyOn(gsap, 'timeline');

	await tearPack(aPack());

	expect(timeline).not.toHaveBeenCalled();
});

test('a pack does not charge or relax with reduced motion', () => {
	askForReducedMotion(true);
	const pack = aPack();
	const to = vi.spyOn(gsap, 'to');

	chargePack(pack);
	relaxPack(pack);

	expect(to).not.toHaveBeenCalled();
});

test('a held pack charges, and letting go relaxes it', () => {
	askForReducedMotion(false);
	const pack = aPack();
	const to = vi.spyOn(gsap, 'to');

	chargePack(pack);
	const charged = to.mock.calls.length;
	relaxPack(pack);

	expect(charged).toBeGreaterThan(0);
	expect(to.mock.calls.length).toBeGreaterThan(charged);
});

test('a relax with no charge does nothing', () => {
	askForReducedMotion(false);
	const to = vi.spyOn(gsap, 'to');

	relaxPack(aPack());

	expect(to).not.toHaveBeenCalled();
});

test('a tear takes 1.2 seconds or less and resolves when it ends', async () => {
	askForReducedMotion(false);
	const timeline = vi.spyOn(gsap, 'timeline');

	const done = tearPack(aPack());
	const built = timeline.mock.results[0]?.value as gsap.core.Timeline;
	expect(built.duration()).toBeLessThanOrEqual(1.2);
	built.progress(1);

	await expect(done).resolves.toBeUndefined();
});

test('a tear takes over from a charge that is still running', () => {
	askForReducedMotion(false);
	const pack = aPack();
	chargePack(pack);

	void tearPack(pack);

	expect(gsap.getTweensOf(pack).filter((tween) => tween.isActive() || !tween.paused())).not.toHaveLength(0);
});
