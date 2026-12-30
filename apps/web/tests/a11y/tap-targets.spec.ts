import { expect, test, type Page } from '@playwright/test';

const MIN_TARGET_PX = 44;
const NARROW_PHONE = { width: 320, height: 568 };

/** Describes every link and button on the page that is smaller than the minimum target. */
async function findSmallTargets(page: Page): Promise<string[]> {
	return page.locator('a, button').evaluateAll(
		(elements, minPx) =>
			elements
				.map((element) => ({ name: element.textContent, box: element.getBoundingClientRect() }))
				.filter(({ box }) => box.width < minPx || box.height < minPx)
				.map(({ name, box }) => `${name}: ${String(box.width)} by ${String(box.height)}`),
		MIN_TARGET_PX
	);
}

test('every link and button on the home page is at least 44 pixels each way @engines', async ({
	page
}) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shop');

	expect(await findSmallTargets(page)).toEqual([]);
});

test('every link and button on the not-found page is at least 44 pixels each way @engines', async ({
	page
}) => {
	await page.goto('/no-such-page');
	await expect(page.getByRole('link', { name: 'Go to Packs' })).toBeVisible();

	expect(await findSmallTargets(page)).toEqual([]);
});

test('a short link inside a sentence is at least 44 pixels each way @engines', async ({ page }) => {
	await page.goto('/');
	// The coin count is drawn by the browser after the app has taken over the page. Nodes added
	// before that are thrown away when it does.
	await expect(page.getByText(/^\d+ coins?$/)).toBeVisible();
	await page.locator('main').evaluate((main) => {
		const sentence = document.createElement('p');
		const link = document.createElement('a');
		link.href = '/';
		link.textContent = 'x';
		sentence.append('Tap ', link, ' to go to the start.');
		main.append(sentence);
	});
	await expect(page.getByRole('link', { name: 'x' })).toBeVisible();

	expect(await findSmallTargets(page)).toEqual([]);
});

test('the not-found page has no sideways scroll at 320 pixels wide @engines', async ({ page }) => {
	await page.setViewportSize(NARROW_PHONE);
	await page.goto('/no-such-page');
	await expect(page.getByRole('link', { name: 'Go to Packs' })).toBeVisible();

	const overflowPx = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);

	expect(overflowPx).toBeLessThanOrEqual(0);
});

test('on a 360 pixel phone the tab bar sits at the bottom with 48 pixel tabs @engines', async ({
	page
}) => {
	await page.setViewportSize({ width: 360, height: 640 });
	await page.goto('/packs');
	const nav = page.getByRole('navigation', { name: 'Views' });
	await expect(nav).toBeVisible();

	const bar = await nav.boundingBox();
	const tabs = await nav
		.getByRole('link')
		.evaluateAll((links) => links.map((link) => link.getBoundingClientRect()));

	expect(bar?.y).toBeGreaterThan(640 / 2);
	expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeCloseTo(640, 0);
	expect(tabs).toHaveLength(4);
	expect(tabs.filter((tab) => tab.height < 48 || tab.width < 48)).toEqual([]);
});

test('on a 360 pixel phone each tab takes the tap, even over the Shop content @engines', async ({
	page
}) => {
	await page.setViewportSize({ width: 360, height: 640 });
	await page.goto('/packs');
	const nav = page.getByRole('navigation', { name: 'Views' });
	await expect(nav).toBeVisible();
	// Scroll so the packs pass under the bar, as they do when a child scrolls.
	await page.evaluate(() => {
		window.scrollTo(0, document.body.scrollHeight / 2);
	});

	const covered = await nav.getByRole('link').evaluateAll((links) =>
		links
			.filter((link) => {
				const box = link.getBoundingClientRect();
				const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
				return !link.contains(top);
			})
			.map((link) => link.textContent)
	);

	expect(covered).toEqual([]);
});
