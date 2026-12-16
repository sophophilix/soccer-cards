import { gsap } from 'gsap';
import { prefersStill } from './motion.ts';

/** Timings from the prototype's `staggerIn`, in seconds. docs/design/brand-kit.md lists them. */
const STAGGER = { from: 0.8, risePx: 20, time: 0.42, gap: 0.06, start: 0.12, max: 12 } as const;

/** Pops `targets` in together, after `turn` gaps. Each carries `data-popping` until it lands. */
function popIn(targets: HTMLElement[], turn: number): void {
	// A card's own CSS transition would smooth the writes and flatten the overshoot.
	for (const node of targets) {
		node.style.transition = 'none';
		node.dataset['popping'] = '';
	}
	gsap.from(targets, {
		y: STAGGER.risePx,
		scale: STAGGER.from,
		opacity: 0,
		duration: STAGGER.time,
		delay: STAGGER.start + turn * STAGGER.gap,
		ease: 'back.out(1.7)',
		immediateRender: true,
		clearProps: 'transform,opacity,transition',
		onComplete: () => {
			for (const node of targets) delete node.dataset['popping'];
		}
	});
}

/**
 * Pops cards, tiles and list items in one after another. The first 12 each get their own turn and
 * the rest appear together with the 12th. Each one ends at its own opacity, so a dimmed card never
 * flashes to full. Reduced motion shows them at once.
 */
export function staggerIn(nodes: Iterable<HTMLElement>, firstIndex = 0): void {
	if (prefersStill()) return;
	const all = [...nodes];
	all.slice(0, STAGGER.max).forEach((node, index) => {
		popIn([node], firstIndex + index);
	});
	const rest = all.slice(STAGGER.max);
	if (rest.length > 0) popIn(rest, firstIndex + STAGGER.max - 1);
}

/** A Svelte attachment that pops in the children of its element that match `selector`. */
export function popChildrenIn(selector: string): (element: Element) => void {
	return (element) => {
		staggerIn(element.querySelectorAll<HTMLElement>(selector));
	};
}
