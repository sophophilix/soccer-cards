import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { waitForPopIn } from '../wait-for-pop-in.ts';

for (const colorScheme of ['light', 'dark'] as const) {
	test.describe(`with the system in ${colorScheme} mode`, () => {
		test.use({ colorScheme });

		for (const path of ['/', '/packs', '/match', '/games', '/cards', '/me', '/guide', '/credits']) {
			test(`${path} has no accessibility violation`, async ({ page }) => {
				await page.goto(path);
				await page.evaluate(async () => document.fonts.ready);
				// Scan the board, not the line shown while a game loads.
				await expect(page.getByText('Getting the players ready…')).toHaveCount(0);
				await expect(page.getByText('Getting your cards ready…')).toHaveCount(0);

				// Cards and tiles pop in on a view. Measure the settled view, as a child sees it.
				await waitForPopIn(page);

				const results = await new AxeBuilder({ page }).exclude('[data-art]').analyze();

				expect(results.violations).toEqual([]);
				// Axe sets aside text it can't measure, such as text on the stripes. None may be.
				expect(results.incomplete.filter((check) => check.id === 'color-contrast')).toEqual([]);
			});
		}

		test('the not-found page has no accessibility violation', async ({ page }) => {
			await page.goto('/no-such-page');
			await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');

			const results = await new AxeBuilder({ page }).exclude('[data-art]').analyze();

			expect(results.violations).toEqual([]);
		});
	});
}
