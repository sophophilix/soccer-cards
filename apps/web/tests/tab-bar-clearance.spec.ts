import { expect, test, type Page } from '@playwright/test';
import { createPlayerState } from '@soccer-cards/game';
import { readFile } from 'node:fs/promises';
import { STATE_KEY } from '../src/lib/state/player-store.ts';

const PHONE = { width: 360, height: 640 };
const NARROW_PHONE = { width: 320, height: 568 };
const LANDSCAPE_PHONE = { width: 740, height: 360 };

const example = async (name: string): Promise<unknown> =>
	JSON.parse(await readFile(`../../packages/schema/schemas/v1/examples/${name}`, 'utf8'));

/** Serves invented players and saves a collection of them, so the Cards and Guide pages have content. */
async function ownCards(page: Page): Promise<void> {
	const players = [await example('player.outfield.json'), await example('player.goalkeeper.json')];
	const clubs = [await example('club.example.json')];
	await page.route('**/api/v1/players.json', (route) => route.fulfill({ json: { players } }));
	await page.route('**/api/v1/clubs.json', (route) => route.fulfill({ json: { clubs } }));
	await page.route('**/api/v1/photos/**', (route) => route.fulfill({ status: 404 }));
	const collection = { 'tavi-brightwell': 2, 'juno-marshwick': 1 };
	await saveState(page, { ...createPlayerState(), collection });
}

async function saveState(page: Page, state: unknown): Promise<void> {
	await page.addInitScript(
		([key, text]) => {
			if (localStorage.getItem(key) === null) localStorage.setItem(key, text);
		},
		[STATE_KEY, JSON.stringify(state)] as const
	);
}

/** Serves a squad of 11 and saves a player who owns them, so a match can be played. */
async function ownSquad(page: Page): Promise<void> {
	const ratings = {
		pace: 80,
		shooting: 70,
		passing: 60,
		dribbling: 75,
		defending: 40,
		physical: 65
	};
	const lineup = [
		['GOALKEEPER', 'BASE', 1],
		['DEFENDER', 'BASE', 4],
		['MIDFIELDER', 'BASE', 4],
		['FORWARD', 'BASE', 2],
		['FORWARD', 'RARE', 1],
		['MIDFIELDER', 'LEGEND', 1],
		['GOALKEEPER', 'ICON', 1]
	] as const;
	let count = 0;
	const players = lineup.flatMap(([position, tier, copies]) =>
		Array.from({ length: copies }, () => {
			count += 1;
			return {
				name: `players/p-${String(count)}`,
				displayName: `Name ${String(count)}`,
				state: 'ACTIVE',
				club: 'clubs/test-club',
				nationalTeamCode: 'ENG',
				position,
				tier,
				cardNumber: 70,
				outfieldRatings: ratings,
				playStats: { attack: 70, defence: 60, control: 65, overall: 70 }
			};
		})
	);
	const club = { name: 'clubs/test-club', displayName: 'Test Club' };
	await page.route('**/api/v1/players.json', (route) => route.fulfill({ json: { players } }));
	await page.route('**/api/v1/clubs.json', (route) => route.fulfill({ json: { clubs: [club] } }));
	const owned = players.filter((player) => player.tier === 'BASE').map((player) => player.name);
	const collection = Object.fromEntries(owned.map((name) => [name.replace('players/', ''), 1]));
	await saveState(page, { ...createPlayerState(), collection });
}

/**
 * Scrolls to the end of the page and returns how far the lowest control in the page sits above
 * the tab bar's top edge. Negative means some of it is under the bar.
 */
async function gapAboveBar(page: Page): Promise<number> {
	return page.evaluate(() => {
		window.scrollTo(0, document.documentElement.scrollHeight);
		const bar = document.querySelector('nav[aria-label="Views"]');
		const controls = [...document.querySelectorAll('main a, main button')].filter(
			(control) => control.getClientRects().length > 0
		);
		const lowest = Math.max(...controls.map((control) => control.getBoundingClientRect().bottom));
		return (bar?.getBoundingClientRect().top ?? Number.NaN) - lowest;
	});
}

const VIEWS = [
	{ path: '/packs', ready: (page: Page) => page.getByRole('heading', { name: 'Open a pack' }) },
	{ path: '/cards', ready: (page: Page) => page.getByRole('listitem').first() },
	{ path: '/guide', ready: (page: Page) => page.getByRole('button', { name: 'Start again' }) }
];

for (const size of [PHONE, NARROW_PHONE]) {
	for (const { path, ready } of VIEWS) {
		test(`the last control on ${path} clears the tab bar at ${String(size.width)} pixels wide @engines`, async ({
			page
		}) => {
			await page.setViewportSize(size);
			await ownCards(page);
			await page.goto(path);
			await expect(ready(page)).toBeVisible();

			await expect.poll(() => gapAboveBar(page)).toBeGreaterThanOrEqual(0);
		});
	}
}

for (const size of [PHONE, LANDSCAPE_PHONE]) {
	test(`the match controls clear the tab bar at ${String(size.width)} by ${String(size.height)} @engines`, async ({
		page
	}) => {
		await page.setViewportSize(size);
		await ownSquad(page);
		await page.goto('/match');
		await page.getByRole('button', { name: 'Kick off' }).click();
		await expect(page.getByRole('button', { name: 'Skip to full time' })).toBeVisible();

		await expect.poll(() => gapAboveBar(page)).toBeGreaterThanOrEqual(0);
	});
}

test('a toast sits fully above the tab bar at 360 pixels wide @engines', async ({ page }) => {
	await page.setViewportSize(PHONE);
	await ownCards(page);
	await page.goto('/guide');
	await expect(page.getByRole('button', { name: 'Start again' })).toBeVisible();
	// The toast is measured the moment it is shown, so a slow run can't miss its short life.
	await page.evaluate(() => {
		const toast = document.querySelector<HTMLElement>('.toast');
		const bar = document.querySelector('nav[aria-label="Views"]');
		const target = window as unknown as { toastGap: Promise<number> };
		target.toastGap = new Promise((resolve) => {
			new MutationObserver((_records, observer) => {
				if (!toast || toast.hidden) return;
				observer.disconnect();
				resolve(
					(bar?.getBoundingClientRect().top ?? Number.NaN) - toast.getBoundingClientRect().bottom
				);
			}).observe(toast ?? document.body, { attributes: true, attributeFilter: ['hidden'] });
		});
	});

	await page.getByRole('button', { name: 'Start again' }).click();
	await page.getByRole('button', { name: 'Tap again to delete all cards' }).click();
	const gap = await page.evaluate(
		() => (window as unknown as { toastGap: Promise<number> }).toastGap
	);

	expect(gap).toBeGreaterThanOrEqual(0);
});
