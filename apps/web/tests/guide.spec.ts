import { expect, test, type Page } from '@playwright/test';

const overflowOf = (page: Page): Promise<number> =>
	page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('the guide links to the credits, which do not scroll sideways at 320 pixels', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 700 });
	await page.goto('/guide');

	await expect(page.getByRole('link', { name: 'Credits and licences' })).toBeVisible();
	expect(await overflowOf(page)).toBeLessThanOrEqual(0);

	await page.goto('/credits');

	await expect(page.getByRole('heading', { name: 'Music and sounds' })).toBeVisible();
	await expect(page.getByText('From Wikimedia Commons:').first()).toBeVisible();
	expect(await overflowOf(page)).toBeLessThanOrEqual(0);
});
