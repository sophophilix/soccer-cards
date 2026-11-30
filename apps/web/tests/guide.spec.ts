import { expect, test } from '@playwright/test';

test('the guide credits the sounds and does not scroll sideways at 320 pixels', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 700 });
	await page.goto('/guide');

	const heading = page.getByRole('heading', { name: 'Music and sounds' });
	await heading.scrollIntoViewIfNeeded();
	await expect(heading).toBeVisible();
	await expect(page.getByText('From Wikimedia Commons:').first()).toBeVisible();
	await expect(page.locator('.sound-credits a')).toHaveCount(0);
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(overflow).toBeLessThanOrEqual(0);
});
