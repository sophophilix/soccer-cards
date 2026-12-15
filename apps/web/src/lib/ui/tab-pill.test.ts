import { gsap } from 'gsap';
import { afterEach, expect, test, vi } from 'vitest';
import { slidePill } from './tab-pill.ts';

afterEach(() => {
	vi.unstubAllGlobals();
	gsap.globalTimeline.clear();
});

/** Stubs the player's motion setting. */
function askForReducedMotion(reduce: boolean): void {
	vi.stubGlobal('window', {
		matchMedia: (query: string) => ({ matches: reduce, media: query })
	});
}

function aBox(): object {
	return {};
}

test('with reduced motion the pill jumps to its tab at once', async () => {
	askForReducedMotion(true);
	const pill = aBox();
	const fill = aBox();

	await slidePill(pill, fill, 120);

	expect(gsap.getProperty(pill, 'x')).toBe(120);
	expect(gsap.getTweensOf(pill)).toHaveLength(0);
});

test('a sliding pill starts from where it is and lands on its tab, not squashed', () => {
	askForReducedMotion(false);
	const pill = aBox();
	const fill = aBox();
	gsap.set(pill, { x: 40 });

	void slidePill(pill, fill, 200);
	gsap.globalTimeline.progress(0);
	expect(gsap.getProperty(pill, 'x')).toBe(40);
	gsap.globalTimeline.progress(1);

	expect(gsap.getProperty(pill, 'x')).toBe(200);
	expect(gsap.getProperty(pill, 'scaleX')).toBe(1);
	expect(gsap.getProperty(pill, 'scaleY')).toBe(1);
});

test('the pill squashes plainly as it lands', () => {
	askForReducedMotion(false);
	const pill = aBox();
	const fill = aBox();

	void slidePill(pill, fill, 200);

	const widest = Math.max(...gsap.getTweensOf(pill).map((tween) => Number(tween.vars.scaleX ?? 1)));
	const flattest = Math.min(
		...gsap.getTweensOf(pill).map((tween) => Number(tween.vars.scaleY ?? 1))
	);

	expect(widest).toBeGreaterThanOrEqual(1.2);
	expect(flattest).toBeLessThanOrEqual(0.75);
});

test('a second slide replaces the first instead of queuing behind it', () => {
	askForReducedMotion(false);
	const pill = aBox();
	const fill = aBox();

	void slidePill(pill, fill, 100);
	void slidePill(pill, fill, 300);
	gsap.globalTimeline.progress(1);

	expect(gsap.getProperty(pill, 'x')).toBe(300);
});
