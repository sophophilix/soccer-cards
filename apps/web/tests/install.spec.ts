import { expect, test, type APIRequestContext, type Browser } from '@playwright/test';

const OK_STATUS = 200;
const PITCH_COLOUR = '#0c1914';
const PITCH_RGB = [12, 25, 20];
const STRIPE_RGB = [16, 33, 26];
const PNG_SIGNATURE = '89504e470d0a1a0a';
const PNG_WIDTH_OFFSET = 16;
const PNG_HEIGHT_OFFSET = 20;
const SAFE_ZONE_RATIO = 0.8;
const MASKABLE_SIZE = 512;
const COLOUR_TOLERANCE = 2;
const BALL_WHITE_RGB = [255, 255, 255];
// A point on the ball's white panel, right of the dark centre patch.
const BALL_WHITE_POINT = [366, 236] as const;

interface Manifest {
	readonly description: string;
	readonly scope: string;
	readonly shortcuts?: readonly {
		name: string;
		short_name: string;
		url: string;
		icons: readonly { src: string }[];
	}[];
	readonly screenshots?: readonly {
		src: string;
		sizes: string;
		type: string;
		form_factor: string;
		label: string;
	}[];
	readonly icons: readonly { src: string; sizes: string; purpose?: string }[];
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
		name: 'Ball Mastery',
		short_name: 'Ball Mastery',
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

test('every icon, the touch icon and the favicon are served as a PNG of the size it claims', async ({
	request
}) => {
	const { icons } = await fetchManifest(request);
	const touch = { src: '/icons/apple-touch-icon-180.png', sizes: '180x180' };
	const favicon = { src: '/icons/favicon-32.png', sizes: '32x32' };

	for (const icon of [...icons, touch, favicon]) {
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

test('the maskable icon is only pitch or stripe outside the 80% safe circle', async ({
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
		const isNear = (rgb: readonly number[]): boolean =>
			rgb.every((channel, index) => Math.abs((pixel[index] ?? 0) - channel) <= COLOUR_TOLERANCE);
		expect(isNear(PITCH_RGB) || isNear(STRIPE_RGB), `pixel ${pixel.join(',')}`).toBe(true);
	}
});

test('the 512 icon shows the ball in motion, white at the ball and not the old yellow card', async ({
	request,
	browser
}) => {
	const response = await request.get('/icons/icon-512.png');
	const [pixel] = await readPixels(browser, await response.body(), [BALL_WHITE_POINT]);

	expect(pixel?.slice(0, 3)).toEqual(BALL_WHITE_RGB);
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

const EXPECTED_SHORTCUTS = [
	['Open a pack', '/packs'],
	['My cards', '/cards'],
	['Play a match', '/match'],
	['Training', '/games/training']
] as const;

test('the manifest has the four shortcuts, each inside the scope and each loading', async ({
	request,
	page
}) => {
	const { shortcuts, scope } = await fetchManifest(request);

	expect(shortcuts?.map((shortcut) => [shortcut.name, shortcut.url])).toEqual(EXPECTED_SHORTCUTS);
	for (const shortcut of shortcuts ?? []) {
		expect(shortcut.short_name.length, shortcut.url).toBeGreaterThan(0);
		expect(shortcut.icons.map((icon) => icon.src)).toEqual(['/icons/icon-192.png']);
		expect(shortcut.url.startsWith(scope), shortcut.url).toBe(true);
		const response = await page.goto(shortcut.url);
		expect(response?.status(), shortcut.url).toBe(OK_STATUS);
	}
});

test('every screenshot is a portrait PNG of the size it claims, with a label', async ({
	request
}) => {
	const { screenshots } = await fetchManifest(request);

	expect(screenshots?.length).toBeGreaterThanOrEqual(2);
	expect(screenshots?.length).toBeLessThanOrEqual(3);
	for (const shot of screenshots ?? []) {
		expect(shot.form_factor).toBe('narrow');
		expect(shot.type).toBe('image/png');
		expect(shot.label.length, shot.src).toBeGreaterThan(0);

		const response = await request.get(shot.src);
		expect(response.status(), shot.src).toBe(OK_STATUS);
		const [claimedWidth, claimedHeight] = shot.sizes.split('x').map(Number);
		const size = readPngSize(await response.body());
		expect(size, shot.src).toEqual({ width: claimedWidth, height: claimedHeight });
		expect(size.height, shot.src).toBeGreaterThan(size.width);
	}
});
