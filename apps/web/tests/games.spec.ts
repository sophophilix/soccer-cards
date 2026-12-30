import { expect, test } from '@playwright/test';
import { waitForPopIn } from './wait-for-pop-in.ts';

const MIN_TARGET_PX = 44;

test('Play opens from the tab bar and lists Transfer Trail', async ({ page }) => {
	await page.goto('/packs');

	await page
		.getByRole('navigation', { name: 'Views' })
		.getByRole('link', { name: 'Play' })
		.click();

	await expect(page).toHaveURL(/\/games$/);
	await expect(page.getByText('Pick a game. You win coins for playing.')).toBeVisible();
	const game = page.getByRole('link', { name: /Transfer Trail/ });
	await expect(game).toContainText('Put a player’s clubs in the order they joined them.');
	await expect(game).toHaveAttribute('href', '/games/transfer-trail');
});

test('the Play tab is current on /games/ and /match', async ({ page }) => {
	await page.goto('/games/');

	const current = page.getByRole('navigation', { name: 'Views' }).locator('[aria-current="page"]');
	await expect(current).toHaveText('Play');

	await page.goto('/match');
	await expect(current).toHaveText('Play');
});

test('every game name and blurb starts at the same left edge inside its button', async ({
	page
}) => {
	const BORDER_PX = 2;
	const PADDING_PX = 16;
	await page.goto('/games');
	// The tiles pop in. Measure them once they have landed.
	await waitForPopIn(page);

	const edges = await page.locator('a.gamebtn').evaluateAll((buttons) =>
		buttons.map((button) => {
			const name = button.querySelector('b')?.getBoundingClientRect().left ?? Number.NaN;
			const blurb = button.querySelector('span')?.getBoundingClientRect().left ?? Number.NaN;
			return { button: button.getBoundingClientRect().left, name, blurb };
		})
	);

	expect(edges).toHaveLength(6);
	for (const edge of edges) {
		expect(edge.name).toBeCloseTo(edge.button + BORDER_PX + PADDING_PX, 0);
		expect(edge.blurb).toBeCloseTo(edge.name, 0);
	}
});

for (const width of [320, 360, 390]) {
	test(`five tabs fit at ${String(width)} pixels with no sideways scroll @engines`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height: 700 });
		await page.goto('/games');

		const tabs = page.getByRole('navigation', { name: 'Views' }).getByRole('link');
		await expect(tabs).toHaveText([/^Shop/, /^Cards/, /^Play/, /^Me/, /^Guide/]);
		const boxes = await tabs.evaluateAll((links) =>
			links.map((link) => link.getBoundingClientRect())
		);
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);

		expect(boxes.filter((b) => b.width < MIN_TARGET_PX || b.height < MIN_TARGET_PX)).toEqual([]);
		expect(overflow).toBeLessThanOrEqual(0);
		expect(Math.max(...boxes.map((b) => b.right))).toBeLessThanOrEqual(width);
	});
}
