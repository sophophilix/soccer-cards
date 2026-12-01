import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import GuideView from './GuideView.svelte';

const player = { coins: 0, collection: {}, favourites: [], packs: 0 } as never;

const renderGuide = (): ReturnType<typeof render> =>
	render(GuideView, { player, cardSet: [] as never, faces: new Map(), onreset: () => true });

test('links to the credits page', async () => {
	const screen = await renderGuide();

	await expect
		.element(screen.getByRole('link', { name: 'Credits and licences' }))
		.toHaveAttribute('href', '/credits');
});

test('no longer lists the sound credits', async () => {
	const screen = await renderGuide();

	expect(screen.getByRole('heading', { name: 'Music and sounds' }).elements()).toHaveLength(0);
	expect(screen.getByText(/From Wikimedia Commons/).elements()).toHaveLength(0);
});
