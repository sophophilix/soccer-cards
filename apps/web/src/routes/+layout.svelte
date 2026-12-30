<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';
	import { onNavigate } from '$app/navigation';
	import type { PlayerState } from '@soccer-cards/game';
	import { page } from '$app/state';
	import { installState } from '../lib/install/install-state.svelte.ts';
	import CoinCounter from '../lib/ui/CoinCounter.svelte';
	import TabBar from '../lib/ui/TabBar.svelte';
	import { SAVED_EVENT, browserStorage, createPlayerStore } from '../lib/state/player-store.ts';
	import { prefersStill, springButtonsBack } from '../lib/ui/motion.ts';
	import { slideDirection } from '../lib/ui/view-transition.ts';
	import '../app.css';

	interface Props {
		children: Snippet;
	}

	const { children }: Props = $props();
	// Unknown until the browser has read storage, so the prerendered page shows no number.
	let player = $state<PlayerState | undefined>();
	const coins = $derived(player?.coins);
	const cardCount = $derived(
		player === undefined
			? undefined
			: Object.values(player.collection).reduce((sum, copies) => sum + copies, 0)
	);

	// The browser runs the slide (see the view-transition rules in app.css), so a browser without
	// startViewTransition, or a player who wants less motion, just gets the new screen.
	onNavigate((navigation) => {
		if (!('startViewTransition' in document) || prefersStill()) return;
		const from = navigation.from?.url.pathname;
		const to = navigation.to?.url.pathname;
		if (from === undefined || to === undefined) return;
		const direction = slideDirection(from, to);
		if (direction === 'none') return;
		const root = document.documentElement;
		root.dataset.slide = direction;
		return new Promise<void>((ready) => {
			const transition = document.startViewTransition(async () => {
				ready();
				await navigation.complete.catch(() => undefined);
			});
			// A second tap aborts the first navigation and skips its transition. That isn't an error.
			void transition.ready.catch(() => undefined);
			void transition.finished
				.catch(() => undefined)
				.finally(() => {
					// A later tap may have set its own direction; only clear our own.
					if (root.dataset.slide === direction) delete root.dataset.slide;
				});
		});
	});

	onMount(() => {
		const store = createPlayerStore(browserStorage);
		player = store.load().state;
		// The event carries nothing, so a forged one can only make the store read what it validates.
		const onSaved = (): void => {
			player = store.load().state;
		};
		window.addEventListener(SAVED_EVENT, onSaved);
		const stop = store.subscribe((change) => {
			if (change.outcome !== 'not-saving') player = change.state;
		});
		const stopInstall = installState.start(window);
		const stopSpring = springButtonsBack(document);
		return () => {
			stopSpring();
			window.removeEventListener(SAVED_EVENT, onSaved);
			stop();
			stopInstall();
		};
	});
</script>

<div class="page">
	<header class="masthead">
		<div class="titlerow">
			<p class="game-name">Ball Mastery</p>
			{#if coins !== undefined}
				<CoinCounter {coins} />
			{/if}
		</div>
		<TabBar pathname={page.url.pathname} {cardCount} />
	</header>
	{@render children()}
</div>

<style>
	.page {
		display: grid;
		gap: 22px;
		max-width: 980px;
		margin: 0 auto;
	}

	.masthead {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 20px;
	}

	.titlerow {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 14px;
	}

	/* Up to 767px the tab bar is fixed to the bottom, so the page and the toast clear it. */
	@media (max-width: 767px) {
		/* The masthead's view-transition name makes it a stacking context, so the fixed bar inside
		   it ranks as the masthead does. Without a z-index of its own the masthead sits below
		   the page content in WebKit, which then takes the taps meant for the bar. */
		.masthead {
			position: relative;
			z-index: 15;
		}

		:global(body) {
			padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px));
		}

		:global(body .toast) {
			bottom: calc(86px + env(safe-area-inset-bottom, 0px));
		}
	}

	.game-name {
		font: 400 clamp(24px, 6vw, 36px) / 1 var(--font-display);
		letter-spacing: 0.01em;
	}
</style>
