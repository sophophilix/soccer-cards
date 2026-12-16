import { gsap } from 'gsap';
import { prefersStill } from './motion.ts';

/** Timings from the prototype's `staggerIn`, in seconds. docs/design/brand-kit.md lists them. */
const STAGGER = { from: 0.8, risePx: 20, time: 0.42, gap: 0.06, start: 0.12, max: 12 } as const;

/**
 * Pops cards, tiles and list items in one after another, the first 12 only. Each one ends at its
 * own opacity, so a dimmed card never flashes to full. Reduced motion shows them at once.
 */
export function staggerIn(nodes: Iterable<HTMLElement>, firstIndex = 0): void {
	if (prefersStill()) return;
	[...nodes].slice(0, STAGGER.max).forEach((node, index) => {
		gsap.from(node, {
			y: STAGGER.risePx,
			scale: STAGGER.from,
			opacity: 0,
			duration: STAGGER.time,
			delay: STAGGER.start + (firstIndex + index) * STAGGER.gap,
			ease: 'back.out(2)',
			immediateRender: true,
			clearProps: 'transform,opacity'
		});
	});
}

/** A Svelte attachment that pops in the children of its element that match `selector`. */
export function popChildrenIn(selector: string): (element: Element) => void {
	return (element) => {
		staggerIn(element.querySelectorAll<HTMLElement>(selector));
	};
}
