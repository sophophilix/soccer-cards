import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { createPlayerState } from '@soccer-cards/game';
import { STATE_KEY } from '../../src/lib/state/player-store.ts';

const RATINGS = { pace: 80, shooting: 70, passing: 60, dribbling: 75, defending: 40, physical: 65 };
const POSITIONS = ['GOALKEEPER', 'DEFENDER', 'MIDFIELDER', 'FORWARD'] as const;
const IDS = Array.from({ length: 11 }, (_, place) => `p-${String(place)}`);
const SIZES = [
	{ name: '360 px wide', width: 360, height: 740 },
	{ name: 'desktop width', width: 1280, height: 800 }
] as const;

/** Invented players and a saved player who owns eleven of them, so the pick view opens. */
const players = IDS.map((id, place) => ({
	name: `players/${id}`,
	displayName: `Name ${id}`,
	state: 'ACTIVE',
	club: 'clubs/shared',
	nationalTeamCode: 'ENG',
	position: POSITIONS[place === 0 ? 0 : 1 + (place % 3)],
	tier: 'BASE',
	cardNumber: place + 1,
	outfieldRatings: RATINGS,
	playStats: { attack: 70, defence: 60, control: 65, overall: 70 }
}));

for (const size of SIZES) {
	test(`the Match screen with the sound switches open has no axe violations at ${size.name}`, async ({
		page
	}) => {
		await page.setViewportSize({ width: size.width, height: size.height });
		await page.route('**/api/v1/players.json', (route) => route.fulfill({ json: { players } }));
		await page.route('**/api/v1/clubs.json', (route) =>
			route.fulfill({ json: { clubs: [{ name: 'clubs/shared', displayName: 'Shared FC' }] } })
		);
		await page.route('**/api/v1/photos/**', (route) => route.fulfill({ status: 404 }));
		const state = {
			...createPlayerState(),
			collection: Object.fromEntries(IDS.map((id) => [id, 1]))
		};
		await page.addInitScript(
			([key, text]) => {
				if (localStorage.getItem(key) === null) localStorage.setItem(key, text);
			},
			[STATE_KEY, JSON.stringify(state)] as const
		);
		await page.goto('/match');
		await page.getByRole('button', { name: 'Sound on' }).click();
		const music = page.getByRole('switch', { name: 'Music' });
		await expect(music).toBeVisible();
		const panel = await music.locator('xpath=ancestor::div[1]').boundingBox();
		expect(panel).not.toBeNull();
		expect((panel?.x ?? -1) >= 0 && (panel?.x ?? 0) + (panel?.width ?? 0) <= size.width).toBe(true);

		await page.evaluate(async () => document.fonts.ready);
		const results = await new AxeBuilder({ page }).exclude('[data-art]').analyze();

		expect(results.violations).toEqual([]);
	});
}
