import { expect, test, type Page } from '@playwright/test';

interface PromptWindow {
	promptCalls: number;
}

async function fireInstallEvent(page: Page, standalone: boolean): Promise<void> {
	await page.addInitScript((isStandalone) => {
		const w = window as unknown as PromptWindow;
		w.promptCalls = 0;
		const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
			prompt: () => {
				w.promptCalls += 1;
				return Promise.resolve();
			},
			userChoice: Promise.resolve({ outcome: 'dismissed' })
		});
		if (isStandalone) {
			const original = window.matchMedia.bind(window);
			window.matchMedia = (query: string): MediaQueryList =>
				Object.create(original(query), {
					matches: { value: query.includes('standalone') || original(query).matches }
				}) as MediaQueryList;
		}
		const timer = setInterval(() => {
			window.dispatchEvent(event);
			if (event.defaultPrevented) clearInterval(timer);
		}, 50);
	}, standalone);
}

test('offers the button, and a tap asks the browser to install', async ({ page }) => {
	await fireInstallEvent(page, false);
	await page.goto('/guide');
	await expect(page.getByRole('heading', { name: 'Play it like an app' })).toBeVisible();

	const add = page.getByRole('button', { name: 'Add to home screen' });
	await add.click();

	await expect
		.poll(() => page.evaluate(() => (window as unknown as PromptWindow).promptCalls))
		.toBe(1);
	await expect(add).toHaveCount(0);
});

test('shows nothing when the game runs from the home screen', async ({ page }) => {
	await fireInstallEvent(page, true);
	await page.goto('/guide');
	await expect(page.getByRole('heading', { name: 'Collector guide' })).toBeVisible();

	await expect(page.getByRole('heading', { name: 'Play it like an app' })).toHaveCount(0);
});

test('the home screen points to the install steps, and the link lands on them', async ({
	page
}) => {
	await fireInstallEvent(page, false);
	await page.goto('/');

	await expect(page.getByText('Play it like an app:')).toBeVisible();
	await page.getByRole('link', { name: 'add Ball Mastery to your home screen' }).click();

	await expect(page).toHaveURL(/\/guide#install$/);
	await expect(page.getByRole('heading', { name: 'Play it like an app' })).toBeVisible();
});

test('the packs screen shows no install line', async ({ page }) => {
	await fireInstallEvent(page, false);
	await page.goto('/packs');
	await expect(page.getByRole('heading', { level: 1, name: 'Packs' })).toBeVisible();

	await expect(page.getByText('Play it like an app:')).toHaveCount(0);
});
