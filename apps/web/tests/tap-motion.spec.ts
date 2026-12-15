import { expect, test } from '@playwright/test';

test.describe('a button answers the finger @engines', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/packs');
	});

	test('a primary button moves down while held and returns after release', async ({ page }) => {
		const button = page.locator('.btn.primary:not(:disabled)').first();
		const box = await button.boundingBox();
		if (!box) throw new Error('no primary button on the home view');
		const top = async (): Promise<number> => (await button.boundingBox())?.y ?? Number.NaN;
		const rest = await top();

		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await expect.poll(top).toBeGreaterThanOrEqual(rest + 5);
		await page.mouse.move(0, 0);
		await page.mouse.up();

		await expect.poll(top).toBeCloseTo(rest, 0);
	});

	for (const key of ['Space', 'Enter']) {
		test(`${key} presses a button down while held and lets it return`, async ({ page }) => {
			const button = page.locator('.btn.primary:not(:disabled)').first();
			// The key may also activate the button and move the page, so read the button's own
			// transform and not its place on screen.
			const shift = (): Promise<number> =>
				button.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).m42);
			await button.focus();

			await page.keyboard.down(key);
			await expect.poll(shift).toBeGreaterThanOrEqual(5);
			await page.keyboard.up(key);

			await expect.poll(shift).toBe(0);
		});
	}
});
