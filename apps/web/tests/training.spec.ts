import { expect, test, type Page } from '@playwright/test';
import { createPlayerState } from '@soccer-cards/game';
import { readFile } from 'node:fs/promises';
import { STATE_KEY } from '../src/lib/state/player-store.ts';

const example = async (name: string): Promise<Record<string, unknown>> =>
	JSON.parse(await readFile(`../../packages/schema/schemas/v1/examples/${name}`, 'utf8')) as Record<
		string,
		unknown
	>;

/** Serves invented players, and a saved player whose favourite card is one keep from a level. */
async function ownAFavourite(page: Page): Promise<void> {
	const players = [await example('player.outfield.json')];
	const clubs = [await example('club.example.json')];
	await page.route('**/api/v1/players.json', (route) => route.fulfill({ json: { players } }));
	await page.route('**/api/v1/clubs.json', (route) => route.fulfill({ json: { clubs } }));
	await page.route('**/api/v1/photos/**', (route) => route.fulfill({ status: 404 }));
	const state = {
		...createPlayerState(),
		collection: { 'tavi-brightwell': 1 },
		favourites: ['tavi-brightwell'],
		training: { 'tavi-brightwell': { points: 9, level: 0, bonus: {} } }
	};
	await page.addInitScript(
		([key, value]) => {
			// Only the first load seeds the state, so a reload keeps what the game saved.
			if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
		},
		[STATE_KEY, JSON.stringify(state)] as const
	);
}

// Reduced motion slows the ball 2.2 times, so the band lasts about 0.8 s and a tap lands in it.
// With normal motion the band lasts 0.35 s, so a miss here shows the slowdown is not wired.
test.use({ reducedMotion: 'reduce' });

test('trains a favourite with juggling, and its card shows the bonus on the back', async ({
	page
}) => {
	await ownAFavourite(page);
	await page.goto('/games');
	await page.getByRole('link', { name: /^Training/ }).click();
	await page.getByRole('button', { name: /^Train Tavi Brightwell/ }).click();
	await page.getByRole('button', { name: /^Juggling/ }).click();

	await page.waitForFunction(() => {
		const ball = Number(document.querySelector('[data-ball]')?.getAttribute('cy'));
		return ball >= 150 && ball <= 175;
	});
	await page.keyboard.press('Space');
	await expect(page.getByText('Keeps 1 of 10')).toBeVisible();

	await expect(page.getByRole('heading', { name: '1 point!' })).toBeVisible({ timeout: 15_000 });
	// The words show once on the page and once in the live region for a screen reader.
	await expect(
		page.getByText(/Tavi Brightwell went up a level! Now Passing \+1\./).first()
	).toBeVisible();
	const bar = await page.locator('main .meter').boundingBox();
	expect(bar?.width ?? 0).toBeGreaterThanOrEqual(200);

	await page.goto('/cards');
	await page.getByRole('button', { name: /Tavi Brightwell/ }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('button', { name: /see the back/ }).click();
	await expect(dialog.getByText(/, plus 1 from training/)).toBeAttached();
});
