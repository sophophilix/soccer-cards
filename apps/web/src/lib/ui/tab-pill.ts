import { gsap } from 'gsap';
import { prefersStill } from './motion.ts';

/** The slide's length in seconds, from the Motion table in docs/design/brand-kit.md. */
const PILL_SECONDS = 0.48;
const slides = new WeakMap<HTMLElement, gsap.core.Timeline>();

/** Puts the tab pill at `x` with no motion, for the first placement and for a resize. */
export function jumpPill(pill: HTMLElement, fill: HTMLElement, x: number): void {
	slides.get(pill)?.kill();
	gsap.set(pill, { x, scaleX: 1, scaleY: 1 });
	gsap.set(fill, { opacity: 1 });
}

/**
 * Springs the tab pill to `x` and squashes it as it lands. The pill is already the width of its
 * target, so its round ends stay round. A new slide starts from where the pill is and replaces the
 * one under way. `fill` is the pill's inner colour, hidden while it moves so the ring shows. Resolves
 * when the text may take its resting colour, at once with reduced motion.
 */
export function slidePill(pill: HTMLElement, fill: HTMLElement, x: number): Promise<void> {
	if (prefersStill()) {
		jumpPill(pill, fill, x);
		return Promise.resolve();
	}
	slides.get(pill)?.kill();
	const total = PILL_SECONDS;
	const travel = total * 0.62;
	return new Promise((done) => {
		const timeline = gsap.timeline();
		slides.set(pill, timeline);
		timeline
			.set(pill, { scaleX: 1, scaleY: 1, transformOrigin: '50% 100%' })
			.set(fill, { opacity: 0 })
			.to(pill, { x, duration: travel, ease: 'back.out(1.7)' }, 0)
			.to(fill, { opacity: 1, duration: total * 0.17 }, total * 0.45)
			.to(pill, { scaleX: 1.25, scaleY: 0.7, duration: total * 0.2, ease: 'power2.out' }, travel)
			.to(pill, { scaleX: 1, scaleY: 1, duration: total * 0.22, ease: 'back.out(3)' })
			.call(done, [], total * 0.66);
	});
}
