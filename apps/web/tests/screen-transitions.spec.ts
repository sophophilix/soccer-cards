import { expect, test, type Page } from '@playwright/test';

/** Records each call to startViewTransition and the direction the page set when it ran. */
async function spyOnTransitions(page: Page): Promise<void> {
	await page.addInitScript(() => {
		const calls: string[] = [];
		(window as unknown as { transitionCalls: string[] }).transitionCalls = calls;
		const original = document.startViewTransition.bind(document);
		document.startViewTransition = ((update: () => Promise<void>) => {
			calls.push(document.documentElement.dataset.slide ?? 'none');
			return original(update);
		}) as typeof document.startViewTransition;
	});
}

/** Opens a page and waits until the app is running, so a tap is a client navigation and not a reload. */
async function openAndWaitForApp(page: Page, path: string): Promise<void> {
	await page.goto(path);
	await expect(page.getByRole('banner').getByText(/\d+ coins?/)).toBeVisible();
}

async function calls(page: Page): Promise<string[]> {
	return page.evaluate(() => (window as unknown as { transitionCalls: string[] }).transitionCalls);
}

test.describe('sliding between screens', () => {
	test.skip(
		({ browserName }) => browserName !== 'chromium',
		'Needs same-document view transitions'
	);

	test('slides forward to a tab on the right and back to one on the left', async ({ page }) => {
		await spyOnTransitions(page);
		await openAndWaitForApp(page, '/packs');
		expect(await calls(page)).toEqual([]);

		await page.getByRole('link', { name: 'Cards' }).click();
		await expect(page).toHaveURL(/\/cards\/?$/);
		await page.getByRole('link', { name: 'Match' }).click();
		await expect(page).toHaveURL(/\/match\/?$/);

		expect(await calls(page)).toEqual(['forward', 'back']);
	});

	test('ends on the last tab tapped after two quick taps', async ({ page }) => {
		await spyOnTransitions(page);
		await openAndWaitForApp(page, '/packs');

		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(error.message));

		// The second tap lands as soon as the first transition has started, before it has finished.
		await page.evaluate(async () => {
			const tap = (name: string): void => {
				const link = [...document.querySelectorAll('nav a')].find(
					(a) => a.textContent.trim() === name
				);
				(link as HTMLAnchorElement).click();
			};
			const started = (window as unknown as { transitionCalls: string[] }).transitionCalls;
			tap('Games');
			while (started.length === 0) await new Promise((next) => setTimeout(next, 0));
			tap('Guide');
		});

		await expect(page).toHaveURL(/\/guide\/?$/);
		await expect(page.getByRole('link', { name: 'Guide' })).toHaveAttribute('aria-current', 'page');
		expect(errors).toEqual([]);
	});

	test('pushes the whole width in 0.35s and leaves no sideways scroll', async ({ page }) => {
		await openAndWaitForApp(page, '/packs');

		await page.getByRole('link', { name: 'Cards' }).click();
		const slide = await page.waitForFunction(() => {
			const found = document
				.getAnimations()
				.map((a) => a.effect as KeyframeEffect)
				.filter((e) => e.pseudoElement?.startsWith('::view-transition-') === true);
			const side = (name: string): { transform: unknown; duration: unknown } | undefined => {
				const e = found.find((f) => f.pseudoElement === name);
				if (e === undefined) return undefined;
				const frames = e.getKeyframes().map((k) => String(k.transform));
				return { transform: frames.join('|'), duration: e.getTiming().duration };
			};
			const incoming = side('::view-transition-new(root)');
			const outgoing = side('::view-transition-old(root)');
			return incoming && outgoing ? { incoming, outgoing } : false;
		});
		const { incoming, outgoing } = (await slide.jsonValue()) as {
			incoming: { transform: string; duration: number };
			outgoing: { transform: string; duration: number };
		};

		expect(incoming.transform).toMatch(/^translate(X)?\(100%\)/);
		expect(outgoing.transform).toMatch(/\|translate(X)?\(-100%\)/);
		expect(incoming.duration).toBe(350);
		expect(outgoing.duration).toBe(350);

		await expect(page).toHaveURL(/\/cards\/?$/);
		await page.waitForFunction(() => document.getAnimations().length === 0);
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);
	});

	test.describe('with reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });

		test('starts no transition', async ({ page }) => {
			await spyOnTransitions(page);
			await openAndWaitForApp(page, '/packs');

			await page.getByRole('link', { name: 'Cards' }).click();
			await expect(page).toHaveURL(/\/cards\/?$/);

			expect(await calls(page)).toEqual([]);
		});
	});
});
