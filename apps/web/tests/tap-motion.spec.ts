import { expect, test } from '@playwright/test';
import { createPlayerState } from '@soccer-cards/game';
import { readFile } from 'node:fs/promises';
import { STATE_KEY, createPlayerStore } from '../src/lib/state/player-store.ts';

test('the coin counter shows the saved coins at once @engines', async ({ page }) => {
	let saved = '';
	const store = createPlayerStore(() => ({
		getItem: () => (saved === '' ? null : saved),
		setItem: (_key, text) => (saved = text)
	}));
	store.load();
	store.save({ ...createPlayerState(), coins: 12 });
	await page.addInitScript(
		([key, text]) => {
			localStorage.setItem(key, text);
		},
		[STATE_KEY, saved] as const
	);

	await page.goto('/packs');

	await expect(page.getByText('12 coins', { exact: true })).toBeAttached();
	await expect(page.locator('.coinroll')).toHaveText('12');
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
			new Promise<{ xs: number[]; heldMs: number }>((done) => {
				const xs: number[] = [];
				let setAt = Number.NaN;
				const nav = document.querySelector('nav[aria-label="Views"]');
				// Frame-rate free proof of a slide: the bar is marked while the pill moves, and the mark
				// is held for the length of the slide. A jump clears it at once, so how long it was held
				// tells a slide from a jump. The tap starts a client-side navigation that a busy machine
				// can delay, so nothing here is timed from the tap.
				if (nav) {
					new MutationObserver((records) => {
						for (const record of records) {
							if (record.attributeName !== 'data-sliding') continue;
							if (record.oldValue === null) setAt = performance.now();
							else if (!Number.isNaN(setAt)) done({ xs, heldMs: performance.now() - setAt });
						}
					}).observe(nav, { attributes: true, attributeOldValue: true });
				}
				const bar = document.querySelector('[data-tab-pill]');
				const games = [...document.querySelectorAll('nav a')].find(
					(link) => link.textContent.trim() === 'Games'
				);
				const sample = (): void => {
					xs.push(bar?.getBoundingClientRect().x ?? Number.NaN);
					requestAnimationFrame(sample);
				};
				// A pill that never slides reports no hold, rather than timing the test out.
				setTimeout(() => {
					done({ xs, heldMs: 0 });
				}, 5000);
				if (games instanceof HTMLElement) games.click();
				sample();
			})
	);

	// The slide runs 0.32 s, so a mark held for 150 ms or more was a slide, not a jump.
	expect(seen.heldMs).toBeGreaterThan(150);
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

test('the Cards grid pops in and ends with every card shown @engines', async ({ page }) => {
	const example = async (name: string): Promise<unknown> =>
		JSON.parse(await readFile(`../../packages/schema/schemas/v1/examples/${name}`, 'utf8'));
	const players = [await example('player.outfield.json'), await example('player.goalkeeper.json')];
	const clubs = [await example('club.example.json')];
	await page.route('**/api/v1/players.json', (route) => route.fulfill({ json: { players } }));
	await page.route('**/api/v1/clubs.json', (route) => route.fulfill({ json: { clubs } }));
	await page.route('**/api/v1/photos/**', (route) => route.fulfill({ status: 404 }));
	const collection = { 'tavi-brightwell': 2, 'juno-marshwick': 1, 'removed-player': 1 };
	const text = JSON.stringify({ ...createPlayerState(), collection });
	await page.addInitScript(
		([key, value]) => {
			localStorage.setItem(key, value);
		},
		[STATE_KEY, text] as const
	);

	await page.goto('/cards');

	const items = page.locator('ul.grid > li');
	await expect(items).toHaveCount(3);
	for (const item of await items.all()) {
		await expect(item).toHaveCSS('opacity', '1');
		await expect(item).toHaveCSS('transform', 'none');
	}
});
