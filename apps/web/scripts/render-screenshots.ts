// Renders the install-sheet screenshots the manifest lists, in dark mode, from the built site.
// Run it again after a change to a screen below. Build and serve the site first, then from apps/web:
//   pnpm run build && pnpm run preview --port 8799
//   pnpm exec node scripts/render-screenshots.ts http://localhost:8799
// It uses the Playwright Chromium the tests use. Commit the PNGs it writes.
// A fresh game has no saved state, so nothing here shows a player photo or a credit.
import { chromium } from '@playwright/test';

// @types/node is not a dependency of this task, so name the globals used.
declare const process: { readonly argv: readonly string[] };

interface ShotJob {
	readonly path: string;
	readonly file: string;
}

const SHOTS_FOLDER = decodeURIComponent(
	new URL('../static/screenshots/', import.meta.url).pathname
);
const PHONE_WIDTH_PX = 360;
const PHONE_HEIGHT_PX = 800;
const PIXEL_RATIO = 3;
const SETTLE_MS = 1500;

const JOBS: readonly ShotJob[] = [
	{ path: '/packs', file: 'packs.png' },
	{ path: '/games', file: 'games.png' }
];

const baseUrl = process.argv[2];
if (baseUrl === undefined) {
	throw new Error('Pass the address of the built site, such as http://localhost:8799.');
}

const browser = await chromium.launch();
try {
	const context = await browser.newContext({
		viewport: { width: PHONE_WIDTH_PX, height: PHONE_HEIGHT_PX },
		deviceScaleFactor: PIXEL_RATIO,
		colorScheme: 'dark',
		reducedMotion: 'reduce',
		serviceWorkers: 'block'
	});
	for (const job of JOBS) {
		const page = await context.newPage();
		await page.goto(new URL(job.path, baseUrl).href);
		await page.waitForLoadState('networkidle');
		await page.waitForTimeout(SETTLE_MS);
		await page.screenshot({ path: `${SHOTS_FOLDER}${job.file}` });
		await page.close();
	}
} finally {
	await browser.close();
}
