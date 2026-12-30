import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import GamesMenu from './GamesMenu.svelte';

test('says what the games are for, with nothing taken away', async () => {
	const screen = await render(GamesMenu);

	await expect
		.element(
			screen.getByText('Pick a game. You win coins for playing. Nothing is ever taken away.')
		)
		.toBeVisible();
	await expect.element(screen.getByRole('heading', { name: 'Play' })).toBeVisible();
});

test('offers Transfer Trail as a link to its own page', async () => {
	const screen = await render(GamesMenu);

	const link = screen.getByRole('link', {
		name: /Transfer Trail.*Put a player’s clubs in the order they joined them\./
	});

	await expect.element(link).toHaveAttribute('href', '/games/transfer-trail');
});

test('links to the page with no rel, so the site treats it as its own', async () => {
	const screen = await render(GamesMenu);

	await expect
		.element(screen.getByRole('link', { name: /Transfer Trail/ }))
		.not.toHaveAttribute('rel');
});

test('lists Match first, then the other games, each as a link to its own page', async () => {
	const screen = await render(GamesMenu);

	const links = screen.getByRole('link').elements();
	expect(links.map((link) => link.getAttribute('href'))).toEqual([
		'/match',
		'/games/training',
		'/games/pairs',
		'/games/transfer-trail',
		'/games/connections',
		'/games/guess-the-club'
	]);
});

test('offers Guess the Club with its line', async () => {
	const screen = await render(GamesMenu);

	await expect
		.element(
			screen.getByRole('link', {
				name: /Guess the Club.*Read a career with one club hidden\. Pick the missing club\./
			})
		)
		.toBeVisible();
});

test('offers Training with its line, as a link to its own page', async () => {
	const screen = await render(GamesMenu);

	const link = screen.getByRole('link', {
		name: /Training.*Train your favourite cards with short sessions\./
	});

	await expect.element(link).toHaveAttribute('href', '/games/training');
});

test('offers Match with its line', async () => {
	const screen = await render(GamesMenu);

	await expect
		.element(screen.getByRole('link', { name: /^Match/ }))
		.toHaveAttribute('href', '/match');
});
