import { expect, test, type Page } from '@playwright/test';

/** Records each call to startViewTransition and the direction the page set when it ran. */
async function spyOnTransitions(page: Page): Promise<void> {
	await page.addInitScript(() => {
		const calls: string[] = [];
		(window as unknown as { transitionCalls: string[] }).transitionCalls = calls;
		const original = document.startViewTransition.bind(document);
		document.startViewTransition = ((update: () => Promise<void>) => {
			calls.push(document.documentElement.dataset.slide ?? 'none');
			return original(update);
		}) as typeof document.startViewTransition;
	});
}

/** Opens a page and waits until the app is running, so a tap is a client navigation and not a reload. */
async function openAndWaitForApp(page: Page, path: string): Promise<void> {
	await page.goto(path);
	await expect(page.getByRole('banner').getByText(/\d+ coins?/)).toBeVisible();
}

async function calls(page: Page): Promise<string[]> {
	return page.evaluate(() => (window as unknown as { transitionCalls: string[] }).transitionCalls);
}

test.describe('sliding between screens', () => {
	test.skip(
		({ browserName }) => browserName !== 'chromium',
		'Needs same-document view transitions'
	);

	test('slides forward to a tab on the right and back to one on the left', async ({ page }) => {
		await spyOnTransitions(page);
		await openAndWaitForApp(page, '/packs');
		expect(await calls(page)).toEqual([]);

		await page.getByRole('link', { name: 'Cards' }).click();
		await expect(page).toHaveURL(/\/cards\/?$/);
		await page.getByRole('link', { name: 'Match' }).click();
		await expect(page).toHaveURL(/\/match\/?$/);

		expect(await calls(page)).toEqual(['forward', 'back']);
	});

	test('ends on the last tab tapped after two quick taps', async ({ page }) => {
		await spyOnTransitions(page);
		await openAndWaitForApp(page, '/packs');

		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(error.message));

		// The second tap lands as soon as the first transition has started, before it has finished.
		await page.evaluate(async () => {
			const tap = (name: string): void => {
				const link = [...document.querySelectorAll('nav a')].find(
					(a) => a.textContent.trim() === name
				);
				(link as HTMLAnchorElement).click();
			};
			const started = (window as unknown as { transitionCalls: string[] }).transitionCalls;
			tap('Games');
			while (started.length === 0) await new Promise((next) => setTimeout(next, 0));
			tap('Guide');
		});

		await expect(page).toHaveURL(/\/guide\/?$/);
		await expect(page.getByRole('link', { name: 'Guide' })).toHaveAttribute('aria-current', 'page');
		expect(errors).toEqual([]);
	});

	test.describe('with reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });

		test('starts no transition', async ({ page }) => {
			await spyOnTransitions(page);
			await openAndWaitForApp(page, '/packs');

			await page.getByRole('link', { name: 'Cards' }).click();
			await expect(page).toHaveURL(/\/cards\/?$/);

			expect(await calls(page)).toEqual([]);
		});
	});
});
