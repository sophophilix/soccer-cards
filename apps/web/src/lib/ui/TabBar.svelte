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

	const VIEWS = [
		{ name: 'Packs', path: '/packs' },
		{ name: 'Match', path: '/match' },
		{ name: 'Games', path: '/games' },
		{ name: 'Cards', path: '/cards' },
		{ name: 'Guide', path: '/guide' }
	] as const;

	// The start page shows the Packs view, so its tab is current there too.
	const currentPath = $derived.by(() => {
		const trimmed = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
		return trimmed === resolve('/') ? resolve('/packs') : trimmed;
	});

	// A tab is current on its own address and on any page under it.
	function isCurrent(href: string): boolean {
		return currentPath === href || currentPath.startsWith(`${href}/`);
	}

	const currentHref = $derived(VIEWS.map((view) => resolve(view.path)).find(isCurrent));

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
		<a {href} aria-current={isCurrent(href) ? 'page' : undefined}>
			{view.name}{#if view.name === 'Cards' && cardCount !== undefined}&nbsp;({cardCount}){/if}
		</a>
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
</style>
