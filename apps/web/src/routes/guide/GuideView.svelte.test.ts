import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import GuideView from './GuideView.svelte';

const player = { coins: 0, collection: {}, favourites: [], packs: 0 } as never;

test('links to the credits page and lists no sound credits', async () => {
	const screen = await render(GuideView, {
		player,
		cardSet: [] as never,
		faces: new Map(),
		onreset: () => true
	});

	await expect
		.element(screen.getByRole('link', { name: 'Credits and licences' }))
		.toHaveAttribute('href', '/credits');
	expect(screen.getByText(/From Wikimedia Commons/).elements()).toHaveLength(0);
});
