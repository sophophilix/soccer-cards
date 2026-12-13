// Renders the app icons from the two SVGs in static/icons.
// Run it again after changing an SVG, from apps/web:
//   pnpm exec node scripts/render-icons.ts
// It uses the Playwright Chromium the tests use. Commit the PNGs it writes.
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

interface IconJob {
	readonly source: string;
	readonly file: string;
	readonly size: number;
	readonly isTransparent: boolean;
}

const ICONS_FOLDER = decodeURIComponent(new URL('../static/icons/', import.meta.url).pathname);

const JOBS: readonly IconJob[] = [
	{ source: 'icon.svg', file: 'icon-192.png', size: 192, isTransparent: false },
	{ source: 'icon.svg', file: 'icon-512.png', size: 512, isTransparent: false },
	{ source: 'icon.svg', file: 'icon-maskable-512.png', size: 512, isTransparent: false },
	{
		source: 'icon-monochrome.svg',
		file: 'icon-monochrome-512.png',
		size: 512,
		isTransparent: true
	},
	{ source: 'icon.svg', file: 'apple-touch-icon-180.png', size: 180, isTransparent: false },
	{ source: 'icon.svg', file: 'favicon-32.png', size: 32, isTransparent: false }
];

const browser = await chromium.launch();
try {
	for (const job of JOBS) {
		const svg = await readFile(`${ICONS_FOLDER}${job.source}`, 'utf8');
		const page = await browser.newPage({ viewport: { width: job.size, height: job.size } });
		await page.setContent(
			`<style>html,body{margin:0;background:transparent}svg{display:block;width:${String(job.size)}px;height:${String(job.size)}px}</style>${svg}`
		);
		await page.screenshot({
			path: `${ICONS_FOLDER}${job.file}`,
			omitBackground: job.isTransparent
		});
		await page.close();
	}
} finally {
	await browser.close();
}
