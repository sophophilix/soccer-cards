import { gsap } from 'gsap';
import { afterEach, expect, test, vi } from 'vitest';
import { staggerIn } from './stagger.ts';

afterEach(() => {
	vi.restoreAllMocks();
	gsap.globalTimeline.clear();
});

function askForReducedMotion(reduce: boolean): void {
	vi.spyOn(window, 'matchMedia').mockImplementation(
		(query) => ({ matches: reduce, media: query }) as MediaQueryList
	);
}

function someNodes(count: number): HTMLElement[] {
	return Array.from({ length: count }, () => {
		const node = document.createElement('div');
		document.body.append(node);
		return node;
	});
}

test('touches at most the first 12 nodes', () => {
	askForReducedMotion(false);
	const nodes = someNodes(20);

	staggerIn(nodes);

	expect(nodes.filter((node) => gsap.getTweensOf(node).length > 0)).toHaveLength(12);
	expect(nodes.slice(12).flatMap((node) => gsap.getTweensOf(node))).toHaveLength(0);
});

test('leaves every node alone with reduced motion', () => {
	askForReducedMotion(true);
	const nodes = someNodes(5);

	staggerIn(nodes);

	expect(nodes.flatMap((node) => gsap.getTweensOf(node))).toHaveLength(0);
});

test('does nothing for an empty list', () => {
	askForReducedMotion(false);

	staggerIn([]);

	expect(gsap.globalTimeline.getChildren()).toHaveLength(0);
});

test('hands a dimmed node back to its own opacity', () => {
	askForReducedMotion(false);
	const [node] = someNodes(1);
	if (!node) throw new Error('no node');
	const dimmer = document.createElement('style');
	dimmer.textContent = '.dim { opacity: 0.5; }';
	document.head.append(dimmer);
	node.className = 'dim';

	staggerIn([node]);
	gsap.globalTimeline.getChildren().forEach((tween) => {
		tween.progress(1);
	});

	expect(getComputedStyle(node).opacity).toBe('0.5');
});
