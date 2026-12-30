import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import TabBar from './TabBar.svelte';

/** Renders the bar at an address and returns its tabs, found by role in the named bar. */
async function renderTabs(pathname: string): Promise<Element[]> {
	const screen = await render(TabBar, { pathname });
	return screen.getByRole('navigation', { name: 'Views' }).getByRole('link').elements();
}

for (const [pathname, current] of [
	['/', ['Shop']],
	['/packs', ['Shop']],
	['/match', ['Play']],
	['/match/', ['Play']],
	['/games', ['Play']],
	['/games/', ['Play']],
	['/games/pairs', ['Play']],
	['/games/transfer-trail', ['Play']],
	['/gamesx', []],
	['/cards', ['Cards']],
	['/guide/', ['Guide']],
	['/no-such-page', []]
] as const) {
	test(`at ${pathname} the current tab is ${current.join('') || 'none'}`, async () => {
		const tabs = await renderTabs(pathname);

		const marked = tabs.filter((tab) => tab.getAttribute('aria-current') === 'page');

		expect(marked.map((tab) => tab.textContent.trim())).toEqual(current);
	});
}

test('each of the four tabs links to its own view', async () => {
	const tabs = await renderTabs('/');

	expect(tabs.map((tab) => [tab.textContent.trim(), tab.getAttribute('href')])).toEqual([
		['Shop', '/packs'],
		['Cards', '/cards'],
		['Play', '/games'],
		['Guide', '/guide']
	]);
});

test('one pill sits under the tabs and is hidden from screen readers', async () => {
	const screen = await render(TabBar, { pathname: '/games' });

	const bar = screen.getByRole('navigation', { name: 'Views' }).element();
	const pills = bar.querySelectorAll('[data-tab-pill]');

	expect(pills).toHaveLength(1);
	expect(pills[0]?.getAttribute('aria-hidden')).toBe('true');
	expect(bar.querySelectorAll('a')).toHaveLength(4);
});

test('each tab has an icon that is hidden from screen readers', async () => {
	const screen = await render(TabBar, { pathname: '/' });

	const bar = screen.getByRole('navigation', { name: 'Views' }).element();
	const icons = bar.querySelectorAll('a > svg');

	expect(icons).toHaveLength(4);
	expect([...icons].every((icon) => icon.getAttribute('aria-hidden') === 'true')).toBe(true);
});

test('the Cards tab keeps the card count in its name, and no tab text has spare spaces', async () => {
	const screen = await render(TabBar, { pathname: '/', cardCount: 10 });

	const tabs = screen.getByRole('navigation', { name: 'Views' }).getByRole('link').elements();

	expect(tabs.map((tab) => tab.textContent)).toEqual(['Shop', 'Cards\u00a0(10)', 'Play', 'Guide']);
	await expect.element(screen.getByRole('link', { name: 'Cards (10)' })).toBeVisible();
});
