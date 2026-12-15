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

function sparksOnPage(): number {
	return document.querySelectorAll('.spark').length;
}

test('shows the number it is given', async () => {
	askForReducedMotion(false);

	const screen = await render(CoinCounter, { coins: 12 });

	await expect.element(screen.getByText('12 coins')).toBeInTheDocument();
	expect(sparksOnPage()).toBe(0);
});

test('says one coin in the singular', async () => {
	const screen = await render(CoinCounter, { coins: 1 });

	await expect.element(screen.getByText('1 coin', { exact: true })).toBeInTheDocument();
});

test('the live region holds only the final number', async () => {
	askForReducedMotion(false);
	const screen = await render(CoinCounter, { coins: 12 });

	await screen.rerender({ coins: 19 });

	const live = document.querySelector('[aria-live="polite"]');
	const heard = [...(live?.children ?? [])].filter(
		(child) => child.getAttribute('aria-hidden') !== 'true'
	);
	expect(heard.map((child) => child.textContent)).toEqual(['19 coins']);
});

test('sparks fly when coins are won', async () => {
	askForReducedMotion(false);
	const screen = await render(CoinCounter, { coins: 12 });

	await screen.rerender({ coins: 17 });

	expect(sparksOnPage()).toBe(8);
});

test('spending coins makes no sparks', async () => {
	askForReducedMotion(false);
	const screen = await render(CoinCounter, { coins: 17 });

	await screen.rerender({ coins: 12 });

	expect(sparksOnPage()).toBe(0);
	await expect.element(screen.getByText('12 coins')).toBeInTheDocument();
});

test('a second win starts again from the shown number without piling up sparks', async () => {
	askForReducedMotion(false);
	const screen = await render(CoinCounter, { coins: 12 });

	await screen.rerender({ coins: 17 });
	await screen.rerender({ coins: 22 });

	expect(sparksOnPage()).toBe(8);
	expect(document.querySelectorAll('.coinroll .dg').length).toBe(2);
});

test('with reduced motion the number changes at once and nothing flies', async () => {
	askForReducedMotion(true);
	const screen = await render(CoinCounter, { coins: 12 });

	await screen.rerender({ coins: 17 });

	expect(sparksOnPage()).toBe(0);
	expect(document.querySelector('.coinroll')?.textContent).toBe('17');
});
