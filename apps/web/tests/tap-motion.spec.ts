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
			// The key may also activate the button and replace it, so read the pressed button's own
			// transform in the same key event, and keep hold of that one node.
			const node = await button.elementHandle();
			await button.focus();
			await page.evaluate(() => {
				document.addEventListener('keydown', () => {
					const pressed = document.querySelector('[data-pressed]');
					const matrix = new DOMMatrix(pressed ? getComputedStyle(pressed).transform : 'none');
					Object.assign(window, { pressedShift: matrix.m42 });
				});
			});

			await page.keyboard.down(key);
			const shift = await page.evaluate(() => Reflect.get(window, 'pressedShift') as number);
			await page.keyboard.up(key);

			expect(shift).toBeGreaterThanOrEqual(5);
			await expect.poll(() => node.evaluate((el) => el.hasAttribute('data-pressed'))).toBe(false);
		});
	}
});

test('the tab pill ends under the tab that was tapped @engines', async ({ page }) => {
	await page.goto('/packs');
	const nav = page.getByRole('navigation', { name: 'Views' });

	await nav.getByRole('link', { name: 'Games' }).click();

	const tab = nav.getByRole('link', { name: 'Games' });
	await expect(tab).toHaveAttribute('aria-current', 'page');
	const pill = nav.locator('[data-tab-pill]');
	await expect
		.poll(async () => {
			const [pillBox, tabBox] = [await pill.boundingBox(), await tab.boundingBox()];
			if (!pillBox || !tabBox) return Number.NaN;
			return Math.abs(pillBox.x - tabBox.x) + Math.abs(pillBox.width - tabBox.width);
		})
		.toBeLessThan(3);
});
