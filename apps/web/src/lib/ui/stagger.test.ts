import { gsap } from 'gsap';
import { afterEach, expect, test, vi } from 'vitest';
import { dealIn, staggerIn } from './stagger.ts';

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

test('gives the first 12 nodes a turn each and the rest one shared tween', () => {
	askForReducedMotion(false);
	const nodes = someNodes(20);

	staggerIn(nodes);

	const own = nodes.slice(0, 12).map((node) => gsap.getTweensOf(node));
	expect(own.every((tweens) => tweens.length === 1)).toBe(true);
	const [twelfth = [], thirteenth = []] = [nodes[11] ?? [], nodes[12] ?? []].map((node) =>
		gsap.getTweensOf(node)
	);
	expect(nodes.slice(12).every((node) => gsap.getTweensOf(node)[0] === thirteenth[0])).toBe(true);
	expect(thirteenth[0]?.delay()).toBe(twelfth[0]?.delay());
});

test('switches the card transition off while it pops', () => {
	askForReducedMotion(false);
	const [node] = someNodes(1);
	if (!node) throw new Error('no node');

	staggerIn([node]);

	expect(node.style.transition).toContain('none');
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

test('marks a node as popping until its pop lands', () => {
	askForReducedMotion(false);
	const [node] = someNodes(1);
	if (!node) throw new Error('no node');

	staggerIn([node]);
	const during = node.hasAttribute('data-popping');
	gsap.getTweensOf(node).forEach((tween) => {
		tween.progress(1);
	});

	expect(during).toBe(true);
	expect(node.hasAttribute('data-popping')).toBe(false);
});

test('deals the first 12 nodes one by one and the rest together', () => {
	askForReducedMotion(false);
	const nodes = someNodes(50);

	dealIn(nodes);

	expect(nodes.slice(0, 12).every((node) => gsap.getTweensOf(node).length === 1)).toBe(true);
	const rest = new Set(nodes.slice(12).map((node) => gsap.getTweensOf(node)[0]));
	expect(rest.size).toBe(1);
	const first = new Set(nodes.slice(0, 12).map((node) => gsap.getTweensOf(node)[0]));
	expect(first.size).toBe(12);
});

test('a deal of 50 cards ends within 2 seconds and marks each card while it deals', () => {
	askForReducedMotion(false);
	const nodes = someNodes(50);

	dealIn(nodes);

	expect(gsap.globalTimeline.duration()).toBeLessThan(2);
	expect(nodes.every((node) => node.dataset.popping !== undefined)).toBe(true);
	expect(nodes.every((node) => node.style.transition.includes('none'))).toBe(true);
});

test('leaves every node alone with reduced motion when dealing', () => {
	askForReducedMotion(true);
	const nodes = someNodes(5);

	dealIn(nodes);

	expect(nodes.flatMap((node) => gsap.getTweensOf(node))).toHaveLength(0);
	expect(nodes.every((node) => node.dataset.popping === undefined)).toBe(true);
});
