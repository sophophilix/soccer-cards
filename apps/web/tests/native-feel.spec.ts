import { expect, test, type Locator, type Page } from '@playwright/test';

const RATINGS = { pace: 80, shooting: 70, passing: 60, dribbling: 75, defending: 40, physical: 65 };

/** Serves an invented card set from the site's own paths, so the test needs no published data. */
async function serveCards(page: Page): Promise<void> {
	const players = Array.from({ length: 8 }, (_, index) => ({
		name: `players/test-player-${String(index)}`,
		displayName: `Test Player ${String(index)}`,
		state: 'ACTIVE',
		club: 'clubs/test-club',
		nationalTeamCode: 'ENG',
		position: 'FORWARD',
		tier: ['BASE', 'RARE', 'LEGEND', 'ICON'][Math.min(index, 3)],
		cardNumber: index + 1,
		outfieldRatings: RATINGS,
		playStats: { attack: 70, defence: 40, control: 60, overall: 60 }
	}));
	const club = { name: 'clubs/test-club', displayName: 'Test Club' };
	await page.route('**/api/v1/players.json', (route) => route.fulfill({ json: { players } }));
	await page.route('**/api/v1/clubs.json', (route) => route.fulfill({ json: { clubs: [club] } }));
}

/** Reads one computed style property of an element. */
async function style(element: Locator, property: string): Promise<string> {
	return element.evaluate(
		(node, name) => getComputedStyle(node).getPropertyValue(name),
		property
	);
}

test.describe('the installed app feel @engines', () => {
	test.beforeEach(async ({ page }) => {
		await serveCards(page);
		await page.goto('/');
	});

	test('the viewport reaches the screen edges and never blocks zoom', async ({ page }) => {
		const content = await page.locator('meta[name="viewport"]').getAttribute('content');

		expect(content).toContain('width=device-width');
		expect(content).toContain('initial-scale=1');
		expect(content).toContain('viewport-fit=cover');
		expect(content).toContain('interactive-widget=resizes-content');
		expect(content).not.toMatch(/user-scalable|maximum-scale/);
	});

	test('dragging past an edge neither reloads nor bounces', async ({ page }) => {
		for (const tag of ['html', 'body']) {
			expect(await style(page.locator(tag), 'overscroll-behavior')).toBe('none');
		}
	});

	test('the page pads by the four safe-area insets', async ({ page }) => {
		const text = await page.evaluate(() =>
			[...document.styleSheets]
				.flatMap((sheet) => [...sheet.cssRules])
				.map((rule) => rule.cssText)
				.join('\n')
		);

		for (const side of ['top', 'right', 'bottom', 'left']) {
			expect(text).toContain(`env(safe-area-inset-${side}`);
		}
	});

	test('taps are quick and show no grey box', async ({ page }) => {
		const link = page.getByRole('navigation', { name: 'Views' }).getByRole('link').first();
		const button = page.getByRole('button').first();

		for (const element of [link, button]) {
			expect(await style(element, 'touch-action')).toBe('manipulation');
			expect(await style(element, '-webkit-tap-highlight-color')).toBe('rgba(0, 0, 0, 0)');
		}
	});

	test('card art and the pack resist selecting and the long-press menu', async ({ page }) => {
		const pack = page.locator('.pack').first();
		await page.getByRole('button', { name: /^Open free pack/ }).click();
		await page.getByRole('button', { name: 'Skip to all cards' }).click();
		const card = page.locator('.card').first();

		for (const element of [card, pack]) {
			expect(await style(element, 'user-select')).toBe('none');
			expect(await style(element, '-webkit-touch-callout')).toBe('none');
		}
	});

	test('a sentence stays selectable', async ({ page }) => {
		const sentence = page.locator('main p').first();

		expect(await style(sentence, 'user-select')).not.toBe('none');
	});
});
