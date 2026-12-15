import { gsap } from 'gsap';
import { afterEach, expect, test, vi } from 'vitest';
import { slidePill } from './tab-pill.ts';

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

function aBox(): HTMLElement {
	const box = document.createElement('div');
	document.body.append(box);
	return box;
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
	gsap.globalTimeline.time(0.48 * 0.62 + 0.48 * 0.2);

	expect(Number(gsap.getProperty(pill, 'scaleX'))).toBeGreaterThanOrEqual(1.2);
	expect(Number(gsap.getProperty(pill, 'scaleY'))).toBeLessThanOrEqual(0.75);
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
