<script lang="ts">
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import { jumpPill, slidePill } from './tab-pill.ts';

	interface Props {
		pathname: string;
		/** How many cards the player holds, shown on the Cards tab once known. */
		cardCount?: number | undefined;
	}

	const { pathname, cardCount }: Props = $props();

	// Play also holds Match, so its tab stays current there.
	const VIEWS = [
		{ name: 'Shop', path: '/packs', icon: 'bag', also: [] },
		{ name: 'Cards', path: '/cards', icon: 'cards', also: [] },
		{ name: 'Play', path: '/games', icon: 'play', also: ['/match'] },
		{ name: 'Me', path: '/me', icon: 'me', also: [] },
		{ name: 'Guide', path: '/guide', icon: 'book', also: [] }
	] as const;

	// The start page shows the Shop view, so its tab is current there too.
	const currentPath = $derived.by(() => {
		const trimmed = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
		return trimmed === resolve('/') ? resolve('/packs') : trimmed;
	});

	// A tab is current on its own address and on any page under it.
	function isCurrent(view: (typeof VIEWS)[number]): boolean {
		return [view.path, ...view.also].some((path) => {
			const href = resolve(path);
			return currentPath === href || currentPath.startsWith(`${href}/`);
		});
	}

	const currentHref = $derived.by(() => {
		const current = VIEWS.find(isCurrent);
		return current && resolve(current.path);
	});

	let bar: HTMLElement | undefined;
	let pill: HTMLElement | undefined;
	let fill: HTMLElement | undefined;
	let placed = false;
	let pillX = 0;

	// One pill, the box of the current tab, moves to it. It is placed with no motion on the first
	// pass, on a resize and when a tab's width changes, and slides when the current tab changes.
	function placePill(slide: boolean, href: string | undefined): void {
		if (!bar || !pill || !fill) return;
		const tab = href ? bar.querySelector<HTMLElement>(`a[href="${href}"]`) : null;
		if (!tab) {
			pill.style.opacity = '0';
			return;
		}
		pill.style.top = `${String(tab.offsetTop)}px`;
		pill.style.height = `${String(tab.offsetHeight)}px`;
		pill.style.width = `${String(tab.offsetWidth)}px`;
		pill.style.opacity = '1';
		bar.dataset.pill = '';
		const x = tab.offsetLeft;
		const from = pillX;
		pillX = x;
		if (!slide || from === x) {
			// A jump cancels a slide under way, which would otherwise leave the label dark.
			delete bar.dataset.sliding;
			jumpPill(pill, fill, x);
			return;
		}
		const nav = bar;
		nav.dataset.sliding = '';
		void slidePill(pill, fill, x).then(() => {
			delete nav.dataset.sliding;
		});
	}

	$effect(() => {
		const href = currentHref;
		placePill(placed, href);
		placed = true;
	});

	// One observer for the life of the bar. Each observe() reports once at once, so an observer made
	// per address change would jump the pill to its end and cancel the slide that had just begun.
	$effect(() => {
		if (!bar || typeof ResizeObserver === 'undefined') return;
		const watch = new ResizeObserver(() => {
			placePill(
				false,
				untrack(() => currentHref)
			);
		});
		for (const link of bar.querySelectorAll('a')) watch.observe(link);
		return () => {
			watch.disconnect();
		};
	});
</script>

<nav aria-label="Views" bind:this={bar}>
	<span class="pill" data-tab-pill aria-hidden="true" bind:this={pill}>
		<i bind:this={fill}></i>
	</span>
	{#each VIEWS as view (view.path)}
		{@const href = resolve(view.path)}
		<!-- Kept on one line: Prettier would add spaces between the parts, which show up in the link text. -->
		<!-- prettier-ignore -->
		<a {href} aria-current={isCurrent(view) ? 'page' : undefined}><svg viewBox="0 0 24 24" aria-hidden="true">{#if view.icon === 'bag'}<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2" />{:else if view.icon === 'cards'}<rect x="7" y="3" width="12" height="16" rx="2" /><path d="M4 7v13a1 1 0 0 0 1 1h10" />{:else if view.icon === 'play'}<circle cx="12" cy="12" r="9" /><path d="M10 8.5v7l5.5-3.5z" />{:else if view.icon === 'me'}<circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7" />{:else}<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7" />{/if}</svg><span class="tl">{view.name}</span>{#if view.name === 'Cards' && cardCount !== undefined}<span class="count">&nbsp;({cardCount})</span>{/if}</a>
	{/each}
</nav>

<style>
	nav {
		position: relative;
		display: flex;
		gap: 4px;
		padding: 4px;
		border: 2px solid var(--fg);
		border-radius: 999px;
		background: var(--surface);
	}

	a {
		flex: 1 1 auto;
		padding: 10px 12px 9px;
		border-radius: 999px;
		color: var(--fg);
		font: 800 16px/1 var(--font-data);
		letter-spacing: 0.08em;
		text-decoration: none;
		text-transform: uppercase;
		white-space: nowrap;
	}

	a {
		position: relative;
		z-index: 1;
	}

	/* The pill is the ring and the fill. The text turns light once it has landed, and stays dark
	   while the pill moves, so it reads on the ring. Without the script the tab fills itself. */
	nav:not([data-sliding]) a[aria-current='page'] {
		color: var(--bg);
	}

	nav:not([data-pill]) a[aria-current='page'] {
		background: var(--fg);
	}

	.pill {
		position: absolute;
		top: 0;
		left: 0;
		z-index: 0;
		box-sizing: border-box;
		border: 2px solid var(--fg);
		border-radius: 999px;
		pointer-events: none;
		opacity: 0;
	}

	.pill i {
		position: absolute;
		inset: -2px;
		border-radius: inherit;
		background: var(--fg);
	}

	svg {
		display: none;
	}

	/* On phones the tabs tighten, and their text shrinks with the screen so the bar
	   fits at 320 pixels even in a wide fallback font, with "Cards (N)" on the Cards tab. */
	@media (max-width: 520px) {
		nav {
			max-width: 100%;
		}
		a {
			padding-inline: 4px;
			font-size: clamp(11px, 3.6vw, 16px);
			letter-spacing: 0.02em;
		}
	}

	/* Up to 767px the bar is fixed to the bottom, inside the safe area: an icon above a short label,
	   each tab 56px tall. The filled pill and the underline mark the current tab, so colour is never
	   the only signal. */
	@media (max-width: 767px) {
		nav {
			position: fixed;
			z-index: 15;
			inset: auto 0 0;
			max-width: none;
			gap: 2px;
			padding: 4px max(6px, env(safe-area-inset-right, 0px))
				calc(4px + env(safe-area-inset-bottom, 0px)) max(6px, env(safe-area-inset-left, 0px));
			border-width: 2px 0 0;
			border-radius: 0;
		}
		a {
			display: grid;
			flex: 1 1 0;
			align-content: center;
			justify-items: center;
			gap: 3px;
			min-width: 0;
			min-height: 56px;
			padding: 6px 2px 5px;
			border-radius: 16px;
			font-size: 14px;
			letter-spacing: 0.04em;
		}
		a[aria-current='page'] {
			text-decoration: underline;
			text-decoration-thickness: 3px;
			text-underline-offset: 3px;
		}
		.pill {
			border-radius: 16px;
		}
		svg {
			display: block;
			width: 24px;
			height: 24px;
			fill: none;
			stroke: currentColor;
			stroke-width: 2.2;
			stroke-linecap: round;
			stroke-linejoin: round;
		}
		/* The count stays in the link's name, but is not drawn: there is no room beside the icon. */
		.count {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}

	/* At 340px wide, or with large text, the labels drop to the icon and stay as the name. */
	@media (max-width: 340px) {
		.tl {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}
</style>
