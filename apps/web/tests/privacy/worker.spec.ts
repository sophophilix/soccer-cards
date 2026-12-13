import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

test('with the worker on, every request stays on the site, no cookie, no policy violation', async ({
	page,
	context,
	baseURL
}) => {
	const origins = new Set<string>();
	const consoleMessages: string[] = [];
	// The context also sees the requests the worker makes, which the page does not.
	context.on('request', (request) => origins.add(new URL(request.url()).origin));
	page.on('console', (message) => consoleMessages.push(message.text()));

	await page.goto('/');
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
	});
	await page.reload();
	await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
	const workerState = await page.evaluate(async () => {
		const registration = await navigator.serviceWorker.getRegistration();
		return registration?.active?.state;
	});
	expect(workerState).toBe('activated');

	await page.goto('/packs');
	await page.getByRole('button', { name: 'Open free pack (2 left)' }).click();
	await page.getByRole('button', { name: 'Skip to all cards' }).click();
	await expect(page.getByRole('heading', { name: 'Your 10 cards' })).toBeVisible();

	await page.goto('/cards');
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await page.goto('/games');
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await page.goto('/match');
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await page.waitForLoadState('networkidle');

	expect([...origins]).toEqual([new URL(baseURL ?? '').origin]);
	expect(await context.cookies()).toEqual([]);
	expect(consoleMessages.filter((text) => text.includes('Content Security Policy'))).toEqual([]);
});
