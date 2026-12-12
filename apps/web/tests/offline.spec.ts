import { expect, test, type Page } from '@playwright/test';

const CARDS_IN_PACK = 10;

/** Visits the home page, waits for the worker to take its place, and reloads so the worker controls the page. */
async function visitUntilControlled(page: Page): Promise<void> {
	await page.goto('/');
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
	});
	await page.reload();
	await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

test.use({ serviceWorkers: 'allow' });

test.describe('after one visit, with no connection', () => {
	test.beforeEach(async ({ page }) => {
		await visitUntilControlled(page);
	});

	test('shows the home page and the other pages', async ({ page, context }) => {
		await context.setOffline(true);

		await page.goto('/packs');
		await expect(page.getByRole('heading', { name: 'Open a pack' })).toBeVisible();
		await page.goto('/cards');
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		await page.goto('/games');
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		await page.goto('/match');
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		await page.goto('/');
		await expect(page.getByRole('button', { name: 'Open free pack (2 left)' })).toBeVisible();
	});

	test('opens a pack and shows its cards', async ({ page, context }) => {
		await context.setOffline(true);
		await page.goto('/');

		await page.getByRole('button', { name: 'Open free pack (2 left)' }).click();
		await page.getByRole('button', { name: 'Skip to all cards' }).click();

		await expect(
			page.getByRole('heading', { name: `Your ${String(CARDS_IN_PACK)} cards` })
		).toBeVisible();
	});

	test('does not keep a request to a path outside the API', async ({ page }) => {
		await page.evaluate(async () => {
			await fetch('/not-a-real-file.json');
		});

		const hits = await page.evaluate(async () => {
			let found = 0;
			for (const name of await globalThis.caches.keys()) {
				const cache = await globalThis.caches.open(name);
				if ((await cache.match('/not-a-real-file.json')) !== undefined) found += 1;
			}
			return found;
		});

		expect(hits).toBe(0);
	});
});
