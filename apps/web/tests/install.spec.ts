import { expect, test, type APIRequestContext, type Browser } from '@playwright/test';

const OK_STATUS = 200;
const PITCH_COLOUR = '#0c1914';
const PITCH_RGB = [12, 25, 20];
const PNG_SIGNATURE = '89504e470d0a1a0a';
const PNG_WIDTH_OFFSET = 16;
const PNG_HEIGHT_OFFSET = 20;
const SAFE_ZONE_RATIO = 0.8;
const MASKABLE_SIZE = 512;
const COLOUR_TOLERANCE = 6;

interface ManifestIcon {
	readonly src: string;
	readonly sizes: string;
	readonly type: string;
	readonly purpose?: string;
}

interface Manifest {
	readonly id: string;
	readonly name: string;
	readonly short_name: string;
	readonly description: string;
	readonly start_url: string;
	readonly scope: string;
	readonly display: string;
	readonly orientation: string;
	readonly theme_color: string;
	readonly background_color: string;
	readonly lang: string;
	readonly categories: readonly string[];
	readonly icons: readonly ManifestIcon[];
}

/** Fetches and parses the manifest the preview serves. */
async function fetchManifest(request: APIRequestContext): Promise<Manifest> {
	const response = await request.get('/manifest.webmanifest');
	expect(response.status()).toBe(OK_STATUS);
	return (await response.json()) as Manifest;
}

/** Reads the width and height a PNG file states in its header. */
function readPngSize(bytes: Buffer): { width: number; height: number } {
	expect(bytes.subarray(0, 8).toString('hex')).toBe(PNG_SIGNATURE);
	return {
		width: bytes.readUInt32BE(PNG_WIDTH_OFFSET),
		height: bytes.readUInt32BE(PNG_HEIGHT_OFFSET)
	};
}

/** Reads the pixels at the given points of a PNG, in a page with no policy of its own. */
async function readPixels(
	browser: Browser,
	png: Buffer,
	points: readonly (readonly [number, number])[]
): Promise<number[][]> {
	const page = await browser.newPage();
	const dataUrl = `data:image/png;base64,${png.toString('base64')}`;
	const pixels = await page.evaluate(
		async ({ url, at }) => {
			const image = new Image();
			image.src = url;
			await image.decode();
			const canvas = document.createElement('canvas');
			canvas.width = image.width;
			canvas.height = image.height;
			const context = canvas.getContext('2d');
			if (!context) return [];
			context.drawImage(image, 0, 0);
			return at.map(([x, y]) => [...context.getImageData(x, y, 1, 1).data]);
		},
		{ url: dataUrl, at: points }
	);
	await page.close();
	return pixels;
}

test('the preview serves a manifest with the fields an installed game needs', async ({
	request
}) => {
	const response = await request.get('/manifest.webmanifest');
	expect(response.headers()['content-type']).toMatch(/manifest\+json|application\/json/);

	const manifest = await fetchManifest(request);

	expect(manifest).toMatchObject({
		id: '/',
		name: 'Soccer Cards',
		short_name: 'Soccer Cards',
		start_url: '/',
		scope: '/',
		display: 'standalone',
		orientation: 'portrait',
		theme_color: PITCH_COLOUR,
		background_color: PITCH_COLOUR,
		lang: 'en',
		categories: ['games', 'kids']
	});
	expect(manifest.description.length).toBeGreaterThan(0);
});

test('the manifest names a 192 and a 512 icon, a maskable one and a monochrome one', async ({
	request
}) => {
	const { icons } = await fetchManifest(request);
	const has = (size: string, purpose: string): boolean =>
		icons.some((icon) => icon.sizes === size && (icon.purpose ?? 'any') === purpose);

	expect(has('192x192', 'any')).toBe(true);
	expect(has('512x512', 'any')).toBe(true);
	expect(has('512x512', 'maskable')).toBe(true);
	expect(has('512x512', 'monochrome')).toBe(true);
});

test('every icon the manifest names is served as a PNG of the size it claims', async ({
	request
}) => {
	const { icons } = await fetchManifest(request);

	for (const icon of icons) {
		const response = await request.get(icon.src);
		expect(response.status(), icon.src).toBe(OK_STATUS);
		expect(response.headers()['content-type'], icon.src).toContain('image/png');

		const [claimedWidth, claimedHeight] = icon.sizes.split('x').map(Number);
		expect(readPngSize(await response.body()), icon.src).toEqual({
			width: claimedWidth,
			height: claimedHeight
		});
	}
});

test('the touch icon and the favicon are served as PNGs of the right size', async ({ request }) => {
	const touch = await request.get('/icons/apple-touch-icon-180.png');
	const favicon = await request.get('/icons/favicon-32.png');

	expect(readPngSize(await touch.body())).toEqual({ width: 180, height: 180 });
	expect(readPngSize(await favicon.body())).toEqual({ width: 32, height: 32 });
});

test('the maskable icon is only pitch outside the 80% safe circle', async ({
	request,
	browser
}) => {
	const { icons } = await fetchManifest(request);
	const maskable = icons.find((icon) => icon.purpose === 'maskable');
	expect(maskable).toBeDefined();
	const png = await (await request.get(maskable?.src ?? '')).body();

	const edge = MASKABLE_SIZE - 1;
	const radius = (MASKABLE_SIZE * SAFE_ZONE_RATIO) / 2;
	const inset = Math.ceil(MASKABLE_SIZE / 2 - radius / Math.SQRT2) - 2;
	const corners = [
		[0, 0],
		[edge, 0],
		[0, edge],
		[edge, edge],
		[inset, inset],
		[edge - inset, inset],
		[inset, edge - inset],
		[edge - inset, edge - inset]
	] as const;

	const pixels = await readPixels(browser, png, corners);

	for (const pixel of pixels) {
		PITCH_RGB.forEach((channel, index) => {
			expect(Math.abs((pixel[index] ?? 0) - channel)).toBeLessThanOrEqual(COLOUR_TOLERANCE);
		});
	}
});

for (const path of ['/', '/guide']) {
	test(`the page at ${path} links the manifest, the favicon and the touch icon`, async ({
		page
	}) => {
		await page.goto(path);

		await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
			'href',
			'/manifest.webmanifest'
		);
		await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /favicon-32\.png$/);
		await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
			'href',
			/apple-touch-icon-180\.png$/
		);
	});
}

test('the theme colour follows the colour scheme', async ({ page }) => {
	await page.goto('/');

	const light = page.locator('meta[name="theme-color"][media="(prefers-color-scheme: light)"]');
	const dark = page.locator('meta[name="theme-color"][media="(prefers-color-scheme: dark)"]');
	await expect(light).toHaveAttribute('content', '#e7f0ea');
	await expect(dark).toHaveAttribute('content', PITCH_COLOUR);
});
