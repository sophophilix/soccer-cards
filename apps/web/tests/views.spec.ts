import { expect, test, type Page } from '@playwright/test';

const MIN_TARGET_PX = 44;
const NARROW_PHONE = { width: 320, height: 568 };

/** Checks the page shows one view: its address, title, single heading and current tab. */
async function expectView(
	page: Page,
	shown: { path: string; title: string },
	tabName: string
): Promise<void> {
	await expect(page).toHaveURL(new RegExp(`/${shown.path}$`));
	await expect(page).toHaveTitle(`${shown.title} · Ball Mastery`);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(shown.title);
	await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
	const current = page.getByRole('navigation', { name: 'Views' }).locator('[aria-current="page"]');
	// The Cards tab adds the number of cards held, as in the prototype: "Cards (10)".
	await expect(current).toHaveText(new RegExp(`^${tabName}(\\s\\(\\d+\\))?$`));
}

/** Finds a tab in the bar by its view's name. */
function tab(page: Page, name: string): ReturnType<Page['getByRole']> {
	return page.getByRole('navigation', { name: 'Views' }).getByRole('link', { name });
}

/** WebKit moves focus to a link only with Alt held, as Safari does by default. */
function focusNextKey(browserName: string): string {
	return browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
}

for (const { path, view, tabName } of [
	{ path: 'packs', view: 'Shop', tabName: 'Shop' },
	{ path: 'cards', view: 'Cards', tabName: 'Cards' },
	{ path: 'games', view: 'Play', tabName: 'Play' },
	{ path: 'match', view: 'Match', tabName: 'Play' },
	{ path: 'me', view: 'Me', tabName: 'Me' },
	{ path: 'guide', view: 'Guide', tabName: 'Guide' }
]) {
	test(`/${path} shows the ${view} view with the ${tabName} tab current`, async ({ page }) => {
		await page.goto(`/${path}`);

		await expectView(page, { path, title: view }, tabName);
	});
}

test('/games/transfer-trail shows its own page', async ({ page }) => {
	await page.goto('/games/transfer-trail');

	await expectView(page, { path: 'games/transfer-trail', title: 'Transfer Trail' }, 'Play');
});

test('/games/connections shows its own page', async ({ page }) => {
	await page.goto('/games/connections');

	await expectView(page, { path: 'games/connections', title: 'Connections' }, 'Play');
});

test('/games/guess-the-club shows its own page', async ({ page }) => {
	await page.goto('/games/guess-the-club');

	await expectView(page, { path: 'games/guess-the-club', title: 'Guess the Club' }, 'Play');
});

test('/games/pairs shows its own page', async ({ page }) => {
	await page.goto('/games/pairs');

	await expectView(page, { path: 'games/pairs', title: 'Pairs' }, 'Play');
});

test('every tab is at least 44 pixels each way at 320 pixels wide @engines', async ({ page }) => {
	await page.setViewportSize(NARROW_PHONE);
	await page.goto('/packs');

	const boxes = await page
		.getByRole('navigation', { name: 'Views' })
		.getByRole('link')
		.evaluateAll((links) => links.map((link) => link.getBoundingClientRect()));

	expect(boxes.filter((box) => box.width < MIN_TARGET_PX || box.height < MIN_TARGET_PX)).toEqual(
		[]
	);
});

test.describe('on a touch screen @engines', () => {
	test.use({ hasTouch: true });

	test('a tap on each tab moves to its view', async ({ page }) => {
		await page.goto('/packs');

		await tab(page, 'Play').tap();
		await expectView(page, { path: 'games', title: 'Play' }, 'Play');
		await tab(page, 'Cards').tap();
		await expectView(page, { path: 'cards', title: 'Cards' }, 'Cards');
		await tab(page, 'Guide').tap();
		await expectView(page, { path: 'guide', title: 'Guide' }, 'Guide');
	});
});

test('the keyboard alone reaches every tab and moves to its view', async ({
	page,
	browserName
}) => {
	await page.goto('/guide');
	const key = focusNextKey(browserName);

	await page.keyboard.press(key);
	await expect(tab(page, 'Shop')).toBeFocused();
	await expect(tab(page, 'Shop')).toHaveCSS('outline-style', 'solid');
	await page.keyboard.press(key);
	await expect(tab(page, 'Cards')).toBeFocused();
	await page.keyboard.press('Enter');

	await expectView(page, { path: 'cards', title: 'Cards' }, 'Cards');
});

for (const { colorScheme, focus } of [
	{ colorScheme: 'light', focus: 'rgb(53, 134, 255)' },
	{ colorScheme: 'dark', focus: 'rgb(61, 139, 255)' }
] as const) {
	test.describe(`with the system in ${colorScheme} mode`, () => {
		test.use({ colorScheme });

		test('a focused tab has that theme’s focus ring colour', async ({ page }) => {
			await page.goto('/packs');

			await tab(page, 'Play').focus();

			await expect(tab(page, 'Play')).toHaveCSS('outline-color', focus);
		});
	});
}

test('back after Shop, Cards and Guide returns to Cards', async ({ page }) => {
	await page.goto('/packs');
	await tab(page, 'Cards').press('Enter');
	await expectView(page, { path: 'cards', title: 'Cards' }, 'Cards');
	await tab(page, 'Guide').press('Enter');
	await expectView(page, { path: 'guide', title: 'Guide' }, 'Guide');

	await page.goBack();

	await expectView(page, { path: 'cards', title: 'Cards' }, 'Cards');
});

test('a reload on Cards stays on Cards', async ({ page }) => {
	await page.goto('/cards');

	await page.reload();

	await expectView(page, { path: 'cards', title: 'Cards' }, 'Cards');
});

test.describe('with reduced motion requested', () => {
	test.use({ reducedMotion: 'reduce' });

	test('a view change runs no animation', async ({ page }) => {
		await page.goto('/packs');

		await tab(page, 'Guide').press('Enter');
		await expectView(page, { path: 'guide', title: 'Guide' }, 'Guide');

		expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
	});
});

test.describe('the Me page', () => {
	test('shows the player, the soon line and a three-shelf cabinet with nothing to type in', async ({
		page
	}) => {
		await page.goto('/me');

		await expect(page.getByRole('img', { name: 'A player in your kit colours' })).toBeVisible();
		await expect(page.getByText('Your player is coming soon')).toBeVisible();
		await expect(page.getByRole('heading', { level: 2, name: 'Trophy cabinet' })).toBeVisible();
		await expect(
			page.getByRole('img', { name: 'An empty trophy cabinet with three shelves' })
		).toBeVisible();
		await expect(page.locator('main input, main textarea, main select')).toHaveCount(0);
		const stored = await page.evaluate(() => globalThis.localStorage.length);
		expect(stored).toBe(0);
	});

	test.describe('with no connection', () => {
		test.use({ serviceWorkers: 'allow' });

		test('reloads from the saved copy', async ({ page, context }) => {
			await page.goto('/me');
			await page.evaluate(async () => {
				await navigator.serviceWorker.ready;
			});
			await page.reload();
			await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

			await context.setOffline(true);
			await page.reload();

			await expect(page.getByRole('heading', { level: 1 })).toHaveText('Me');
		});
	});
});
