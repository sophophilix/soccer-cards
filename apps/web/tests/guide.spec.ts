import { expect, test, type Page } from '@playwright/test';

const overflowOf = (page: Page): Promise<number> =>
	page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('the guide and credits fit 320 pixels, and the guide links on', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 700 });
	await page.goto('/guide');
	await expect(page.getByRole('link', { name: 'Credits and licences' })).toBeVisible();
	expect(await overflowOf(page)).toBeLessThanOrEqual(0);
	await page.goto('/credits');
	await expect(page.getByRole('heading', { name: 'Music and sounds' })).toBeVisible();
	await expect(page.getByText('From Wikimedia Commons:').first()).toBeVisible();
	expect(await overflowOf(page)).toBeLessThanOrEqual(0);
});

test('the Buzz choice survives a reload', async ({ page }) => {
	await page.addInitScript(() => {
		Object.defineProperty(navigator, 'vibrate', { value: () => true, configurable: true });
	});
	await page.goto('/guide');
	await page.getByRole('switch', { name: 'Buzz: on' }).click();
	await expect(page.getByRole('switch', { name: 'Buzz: off' })).toBeVisible();
	await page.reload();
	await expect(page.getByRole('switch', { name: 'Buzz: off' })).toHaveAttribute(
		'aria-checked',
		'false'
	);
});
