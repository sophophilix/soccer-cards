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
	['/me', ['Me']],
	['/guide/', ['Guide']],
	['/no-such-page', []]
] as const) {
	test(`at ${pathname} the current tab is ${current.join('') || 'none'}`, async () => {
		const tabs = await renderTabs(pathname);

		const marked = tabs.filter((tab) => tab.getAttribute('aria-current') === 'page');

		expect(marked.map((tab) => tab.textContent.trim())).toEqual(current);
	});
}

test('each of the five tabs links to its own view', async () => {
	const tabs = await renderTabs('/');

	expect(tabs.map((tab) => [tab.textContent.trim(), tab.getAttribute('href')])).toEqual([
		['Shop', '/packs'],
		['Cards', '/cards'],
		['Play', '/games'],
		['Me', '/me'],
		['Guide', '/guide']
	]);
});

test('one pill sits under the tabs and is hidden from screen readers', async () => {
	const screen = await render(TabBar, { pathname: '/games' });

	const bar = screen.getByRole('navigation', { name: 'Views' }).element();
	const pills = bar.querySelectorAll('[data-tab-pill]');

	expect(pills).toHaveLength(1);
	expect(pills[0]?.getAttribute('aria-hidden')).toBe('true');
	expect(bar.querySelectorAll('a')).toHaveLength(5);
});

test('each tab has an icon that is hidden from screen readers', async () => {
	const screen = await render(TabBar, { pathname: '/' });

	const bar = screen.getByRole('navigation', { name: 'Views' }).element();
	const icons = bar.querySelectorAll('a > svg');

	expect(icons).toHaveLength(5);
	expect([...icons].every((icon) => icon.getAttribute('aria-hidden') === 'true')).toBe(true);
});
