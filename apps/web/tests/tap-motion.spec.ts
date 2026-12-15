import { expect, test } from '@playwright/test';
import { createPlayerState } from '@soccer-cards/game';
import { STATE_KEY, createPlayerStore } from '../src/lib/state/player-store.ts';

/** The saved text of a player holding this many coins. */
function savedWith(coins: number): string {
	let saved = '';
	const store = createPlayerStore(() => ({
		getItem: () => (saved === '' ? null : saved),
		setItem: (_key, text) => (saved = text)
	}));
	store.load();
	store.save({ ...createPlayerState(), coins });
	return saved;
}

test.describe('the coin counter @engines', () => {
	test('shows the saved coins at once and ends on the new number after a change', async ({
		page
	}) => {
		await page.addInitScript(
			([key, text]) => {
				localStorage.setItem(key, text);
			},
			[STATE_KEY, savedWith(12)] as const
		);
		await page.goto('/packs');
		await expect(page.getByText('12 coins', { exact: true })).toBeAttached();

		await page.evaluate(
			([key, text]) => {
				localStorage.setItem(key, text);
				window.dispatchEvent(new CustomEvent('soccer-cards:saved'));
			},
			[STATE_KEY, savedWith(7)] as const
		);

		await expect(page.getByText('7 coins', { exact: true })).toBeAttached();
		await expect(page.locator('.coinroll')).toHaveText('7');
		await expect(page.locator('.spark')).toHaveCount(0);
	});
});

test.describe('a button answers the finger @engines', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/packs');
	});

	test('a primary button moves down while held and returns after release', async ({ page }) => {
		const button = page.locator('.btn.primary:not(:disabled)').first();
		const box = await button.boundingBox();
		if (!box) throw new Error('no primary button on the home view');
		const top = async (): Promise<number> => (await button.boundingBox())?.y ?? Number.NaN;
		const rest = await top();

		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await expect.poll(top).toBeGreaterThanOrEqual(rest + 5);
		await page.mouse.move(0, 0);
		await page.mouse.up();

		await expect.poll(top).toBeCloseTo(rest, 0);
	});

	for (const key of ['Space', 'Enter']) {
		test(`${key} presses a button down while held and lets it return`, async ({ page }) => {
			const button = page.locator('.btn.primary:not(:disabled)').first();
			// The key may also activate the button and replace it, so read the pressed button's own
			// transform in the same key event, and keep hold of that one node.
			const node = await button.elementHandle();
			await button.focus();
			await page.evaluate(() => {
				document.addEventListener('keydown', () => {
					const pressed = document.querySelector('[data-pressed]');
					const matrix = new DOMMatrix(pressed ? getComputedStyle(pressed).transform : 'none');
					Object.assign(window, { pressedShift: matrix.m42 });
				});
			});

			await page.keyboard.down(key);
			const shift = await page.evaluate(() => Reflect.get(window, 'pressedShift') as number);
			await page.keyboard.up(key);

			expect(shift).toBeGreaterThanOrEqual(5);
			await expect.poll(() => node.evaluate((el) => el.hasAttribute('data-pressed'))).toBe(false);
		});
	}
});

test('the tab pill ends under the tab that was tapped @engines', async ({ page }) => {
	await page.goto('/packs');
	const nav = page.getByRole('navigation', { name: 'Views' });

	await nav.getByRole('link', { name: 'Games' }).click();

	const tab = nav.getByRole('link', { name: 'Games' });
	await expect(tab).toHaveAttribute('aria-current', 'page');
	const pill = nav.locator('[data-tab-pill]');
	await expect
		.poll(async () => {
			const [pillBox, tabBox] = [await pill.boundingBox(), await tab.boundingBox()];
			if (!pillBox || !tabBox) return Number.NaN;
			return Math.abs(pillBox.x - tabBox.x) + Math.abs(pillBox.width - tabBox.width);
		})
		.toBeLessThan(3);
});

test('the tab pill passes between the two tabs on its way @engines', async ({
	page,
	browserName
}) => {
	await page.goto('/packs');
	const nav = page.getByRole('navigation', { name: 'Views' });
	const pill = nav.locator('[data-tab-pill]');
	// The pill is placed once the page has hydrated, so a tap now is a client-side move.
	await expect(nav).toHaveAttribute('data-pill');
	const startX = (await pill.boundingBox())?.x ?? Number.NaN;
	const endX = (await nav.getByRole('link', { name: 'Games' }).boundingBox())?.x ?? Number.NaN;

	const seen = await page.evaluate(
		() =>
			new Promise<{ xs: number[]; slid: boolean }>((done) => {
				const xs: number[] = [];
				let slid = false;
				const nav = document.querySelector('nav[aria-label="Views"]');
				// Frame-rate free proof that a slide began: the bar is marked while the pill moves.
				if (nav) {
					new MutationObserver(() => {
						if (nav.hasAttribute('data-sliding')) slid = true;
					}).observe(nav, { attributes: true });
				}
				const bar = document.querySelector('[data-tab-pill]');
				const games = [...document.querySelectorAll('nav a')].find(
					(link) => link.textContent.trim() === 'Games'
				);
				const begin = performance.now();
				const sample = (): void => {
					xs.push(bar?.getBoundingClientRect().x ?? Number.NaN);
					if (performance.now() - begin < 250) requestAnimationFrame(sample);
					else done({ xs, slid });
				};
				if (games instanceof HTMLElement) games.click();
				sample();
			})
	);

	expect(seen.slid).toBe(true);
	// Frame counts vary with the engine and the machine, so only Chromium counts positions.
	if (browserName === 'chromium') {
		const between = seen.xs.filter((x) => x > startX + 6 && x < endX - 6);
		expect(between.length).toBeGreaterThan(0);
	}
	// Once it has landed the label is light again, so it reads on the pill.
	await expect(nav).not.toHaveAttribute('data-sliding');
	const colours = await nav.getByRole('link', { name: 'Games' }).evaluate((link) => ({
		text: getComputedStyle(link).color,
		fill: getComputedStyle(document.querySelector('[data-tab-pill] i') ?? link).backgroundColor
	}));
	expect(colours.text).not.toBe(colours.fill);
});
