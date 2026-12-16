import { gsap } from 'gsap';
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CoinCounter from './CoinCounter.svelte';

afterEach(() => {
	vi.restoreAllMocks();
});

/** Stubs the player's motion setting. */
function askForReducedMotion(reduce: boolean): void {
	vi.spyOn(window, 'matchMedia').mockImplementation(
		(query) => ({ matches: reduce, media: query }) as MediaQueryList
	);
}

const sparks = (): number => document.querySelectorAll('.spark').length;

test('the live region holds only the final number', async () => {
	askForReducedMotion(false);
	const screen = await render(CoinCounter, { coins: 12 });

	await screen.rerender({ coins: 19 });

	const live = document.querySelector('[aria-live="polite"]');
	const heard = [...(live?.children ?? [])].filter(
		(child) => child.getAttribute('aria-hidden') !== 'true' && child.textContent !== ''
	);
	expect(heard.map((child) => child.textContent)).toEqual(['19 coins']);
});

test('sparks fly when coins are won, and a second win does not pile them up', async () => {
	askForReducedMotion(false);
	const screen = await render(CoinCounter, { coins: 12 });

	await screen.rerender({ coins: 17 });
	await screen.rerender({ coins: 22 });

	expect(sparks()).toBe(8);
});

test('a rolling digit never fades, so its contrast holds', async () => {
	askForReducedMotion(false);
	const screen = await render(CoinCounter, { coins: 12 });

	await screen.rerender({ coins: 19 });

	const digits = [...document.querySelectorAll('.coinroll span')];
	expect(digits.map((digit) => getComputedStyle(digit).opacity)).not.toContain('0');
	expect(digits.every((digit) => getComputedStyle(digit).opacity === '1')).toBe(true);
});

test('the spoken label takes no room on screen', async () => {
	await render(CoinCounter, { coins: 12 });

	expect(document.querySelector('.sr-only')?.getBoundingClientRect().width).toBeLessThanOrEqual(1);
});

test('spending coins makes no sparks and no pop', async () => {
	askForReducedMotion(false);
	const screen = await render(CoinCounter, { coins: 17 });

	await screen.rerender({ coins: 12 });

	expect(sparks()).toBe(0);
	expect(gsap.getTweensOf(document.querySelector('.coins'))).toHaveLength(0);
	await expect.element(screen.getByText('12 coins')).toBeInTheDocument();
});

test('with reduced motion the number changes at once and nothing flies', async () => {
	askForReducedMotion(true);
	const screen = await render(CoinCounter, { coins: 12 });

	await screen.rerender({ coins: 17 });

	expect(sparks()).toBe(0);
	expect(document.querySelector('.coinroll')?.textContent).toBe('17');
});
