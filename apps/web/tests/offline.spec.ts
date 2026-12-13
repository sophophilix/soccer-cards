import { expect, test, type Page } from '@playwright/test';

const PHOTO_PATH = '/api/v1/photos/ada-hegerberg.webp';
const UNFETCHED_PHOTO_PATH = '/api/v1/photos/abde-ezzalzouli.webp';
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

/** The status of a fetch made by the page itself, or `failed` when it throws. */
async function fetchStatus(page: Page, path: string): Promise<string> {
	return page.evaluate(async (target) => {
		try {
			return String((await fetch(target)).status);
		} catch {
			return 'failed';
		}
	}, path);
}

/** Whether any cache of the site holds a copy of the path. */
async function isCached(page: Page, path: string): Promise<boolean> {
	return page.evaluate(async (target) => {
		for (const name of await globalThis.caches.keys()) {
			const cache = await globalThis.caches.open(name);
			if ((await cache.match(target)) !== undefined) return true;
		}
		return false;
	}, path);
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

	test('serves a photo that was fetched online', async ({ page, context }) => {
		expect(await fetchStatus(page, PHOTO_PATH)).toBe('200');
		// The worker writes its copy after it returns the answer, so wait for it.
		await expect.poll(() => isCached(page, PHOTO_PATH)).toBe(true);

		await context.setOffline(true);

		expect(await fetchStatus(page, PHOTO_PATH)).toBe('200');
	});

	test('does not serve a photo that was never fetched', async ({ page, context }) => {
		await context.setOffline(true);

		expect(await fetchStatus(page, UNFETCHED_PHOTO_PATH)).toBe('failed');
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
