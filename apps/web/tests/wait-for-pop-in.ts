import { expect, type Page } from '@playwright/test';

/**
 * Waits for the cards and tiles of a view to finish popping in, so a test measures the settled
 * view a child sees. The pop starts once the page has hydrated, so it first gives the mark a
 * moment to appear. A view with nothing to pop waits that moment and goes on.
 */
export async function waitForPopIn(page: Page): Promise<void> {
	const popping = page.locator('[data-popping]');
	await popping
		.first()
		.waitFor({ state: 'attached', timeout: 1500 })
		.catch(() => undefined);
	await expect(popping).toHaveCount(0);
}
