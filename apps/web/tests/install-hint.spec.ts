import { expect, test } from '@playwright/test';

interface PromptWindow {
	promptCalls: number;
}

test.describe('the install section in the guide', () => {
	test('offers the button, and a tap asks the browser to install', async ({ page }) => {
		await page.addInitScript(() => {
			const w = window as unknown as PromptWindow;
			w.promptCalls = 0;
			const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
				prompt: () => {
					w.promptCalls += 1;
					return Promise.resolve();
				},
				userChoice: Promise.resolve({ outcome: 'dismissed' })
			});
			// Chrome fires it early, long before anyone opens the guide.
			setTimeout(() => window.dispatchEvent(event), 0);
		});
		await page.goto('/guide');
		await expect(page.getByRole('heading', { name: 'Play it like an app' })).toBeVisible();

		await page.getByRole('button', { name: 'Add to home screen' }).click();

		await expect
			.poll(() => page.evaluate(() => (window as unknown as PromptWindow).promptCalls))
			.toBe(1);
		await expect(page.getByRole('button', { name: 'Add to home screen' })).toHaveCount(0);
	});

	test('shows nothing when the game runs from the home screen', async ({ page }) => {
		await page.addInitScript(() => {
			const original = window.matchMedia.bind(window);
			window.matchMedia = (query: string): MediaQueryList =>
				query.includes('standalone')
					? ({ ...original(query), matches: true } as MediaQueryList)
					: original(query);
			setTimeout(() => {
				window.dispatchEvent(
					Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
						prompt: () => Promise.resolve(),
						userChoice: Promise.resolve({ outcome: 'dismissed' })
					})
				);
			}, 0);
		});
		await page.goto('/guide');
		await expect(page.getByRole('heading', { name: 'Collector guide' })).toBeVisible();

		await expect(page.getByRole('heading', { name: 'Play it like an app' })).toHaveCount(0);
	});
});
