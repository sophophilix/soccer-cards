<!-- The pack's reveal, one card at a time, and the summary of all its cards. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { PACK_CONTENTS } from '@soccer-cards/game';
	import type { CardId } from '@soccer-cards/game';
	import BigCard from '../../lib/cards/BigCard.svelte';
	import CardSlot from '../../lib/cards/CardSlot.svelte';
	import { TIER_NAMES } from '../../lib/cards/card-front.ts';
	import { prefersStill } from '../../lib/ui/motion.ts';
	import {
		ANNOUNCE_MS,
		announceDeck,
		flyAside,
		stopAnnounce,
		stopShake,
		type LuckyTier
	} from '../../lib/ui/pack-motion.ts';
	import PackCardDialog from './PackCardDialog.svelte';
	import type { CardProps } from './card-props.ts';

	interface Props {
		/** The pack's cards with what each shows, the best last. */
		readonly pack: readonly { readonly id: CardId; readonly props: CardProps }[];
		/** The player's copies of each card. */
		readonly collection: Readonly<Partial<Record<CardId, number>>>;
		/** How many cards are already revealed. */
		readonly shown: number;
		readonly isBusy: boolean;
		readonly onshow: (index: number) => void;
		readonly onadd: () => void;
		/** The next step's main control, so the parent can move focus to it. */
		nextButton?: HTMLButtonElement | undefined;
		addButton?: HTMLButtonElement | undefined;
	}
	let {
		pack,
		collection,
		shown,
		isBusy,
		onshow,
		onadd,
		nextButton = $bindable(),
		addButton = $bindable()
	}: Props = $props();

	// The face-down stack shows up to four cards. A tap this soon after a swipe is the swipe's own.
	const FAN = ['f3', 'f2', 'f1', 'f0'] as const;
	const SWIPE_PX = 48;
	const SWIPE_GUARD_MS = 400;

	// The summary card shown large, if any.
	let detail = $state<CardProps>();
	let cardTap = $state<HTMLElement>();
	let swipeFrom: number | undefined;
	let swipeAt = 0;
	const current = $derived(pack[shown]);
	const isJumbo = $derived(pack.length === PACK_CONTENTS.jumbo.base + PACK_CONTENTS.jumbo.lucky);
	const isLast = $derived(shown >= pack.length - 1);
	// The cards still to flip, the top few only. None with reduced motion.
	const fan = $derived(
		prefersStill() ? [] : FAN.slice(Math.max(0, FAN.length - (pack.length - shown - 1)))
	);

	// A lucky card is announced first: the face-up card goes, and the stack glows alone until the
	// burst ends or the next tap. The glow outlives the flip, so it sits outside the keyed card.
	let announcing = $state.raw<LuckyTier>();
	let glowing = $state.raw<{ readonly tier: LuckyTier }>();
	let glowBox = $state<HTMLElement>();
	let deckBox = $state<HTMLElement>();

	$effect(() => {
		const tier = announcing;
		if (tier === undefined) return;
		const timer = setTimeout(flip, ANNOUNCE_MS[tier]);
		return () => {
			clearTimeout(timer);
		};
	});

	$effect(() => {
		const run = glowing;
		const box = glowBox;
		// Svelte sets a bound element to null when it goes.
		if (run === undefined || !box) return;
		void announceDeck(
			box,
			run.tier,
			untrack(() => deckBox)
		).then(() => {
			if (glowing === run) glowing = undefined;
		});
		return () => {
			stopAnnounce(box);
		};
	});

	// What a screen reader hears. The region stays in the page and its text changes, so each lucky
	// card is read, even two in a row.
	let heard = $state('');
	$effect(() => {
		const isLucky =
			announcing !== undefined ||
			(current !== undefined && current.props.front.tier !== 'BASE' && prefersStill());
		heard = '';
		if (!isLucky) return;
		const timer = setTimeout(() => {
			heard = 'A lucky card!';
		}, 0);
		return () => {
			clearTimeout(timer);
		};
	});

	function luckyTierAfter(index: number): LuckyTier | undefined {
		const tier = pack[index + 1]?.props.front.tier;
		return tier === undefined || tier === 'BASE' ? undefined : tier;
	}

	function flip(): void {
		if (deckBox) stopShake(deckBox);
		announcing = undefined;
		onshow(shown + 1);
	}

	/** Sends the face-up card aside, then shows the next. A lucky card is announced first. */
	function advance(direction: 1 | -1 = shown % 2 === 0 ? 1 : -1): void {
		if (announcing !== undefined) {
			flip();
			return;
		}
		if (cardTap) flyAside(cardTap, direction);
		const lucky = luckyTierAfter(shown);
		if (lucky !== undefined && !prefersStill()) {
			announcing = lucky;
			glowing = { tier: lucky };
			return;
		}
		onshow(shown + 1);
	}

	function skip(): void {
		announcing = undefined;
		glowing = undefined;
		onshow(pack.length);
	}

	function onTap(): void {
		if (Date.now() - swipeAt > SWIPE_GUARD_MS) advance();
	}

	function onSwipeEnd(event: PointerEvent): void {
		const distance = swipeFrom === undefined ? 0 : event.clientX - swipeFrom;
		swipeFrom = undefined;
		if (Math.abs(distance) <= SWIPE_PX) return;
		swipeAt = Date.now();
		advance(distance > 0 ? 1 : -1);
	}
</script>

{#if current !== undefined}
	{@const copies = collection[current.id] ?? 0}
	{@const tier = current.props.front.tier}
	{@const isStar = tier === 'LEGEND' || tier === 'ICON'}
	<div class="reveal">
		<div class="row center">
			{#if announcing !== undefined}
				<span class="chip new" data-testid="lucky-chip">A lucky card!</span>
			{:else}
				{#if tier !== 'BASE' && prefersStill()}
					<span class="chip new" data-testid="lucky-chip">A lucky card!</span>
				{/if}
				<span class="chip">Card {shown + 1} of {pack.length}</span>
				<span class={['chip', isStar && tier.toLowerCase()]}>{TIER_NAMES[tier]}</span>
				{#if copies > 0}
					<span class="chip">You have {copies}</span>
				{:else}
					<span class="chip new">New!</span>
				{/if}
			{/if}
		</div>
		<!-- A tap on the card or the stack, or a swipe either way, moves on, as in the prototype.
		     Keyboard and screen reader users have the Next card button below. -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class={['spot', isStar && tier.toLowerCase()]}
			data-testid="spot"
			onpointerdown={(event) => {
				swipeFrom = event.clientX;
			}}
			onpointerup={onSwipeEnd}
		>
			{#if fan.length > 0}
				<div
					class={['deck', isJumbo && 'jumbo']}
					aria-hidden="true"
					bind:this={deckBox}
					onclick={onTap}
				>
					{#each fan as place (place)}<div class={['deckcard', place]}></div>{/each}
				</div>
			{/if}
			{#if glowing !== undefined}
				<div class={['glowbox', glowing.tier.toLowerCase()]} aria-hidden="true" bind:this={glowBox}>
					<span class="glow"></span><span class="burst"></span>
				</div>
			{/if}
			{#if announcing === undefined}
				{#key shown}
					<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
					<div class="cardtap" bind:this={cardTap} onclick={onTap}>
						<BigCard front={current.props.front} arrive />
					</div>
				{/key}
			{/if}
		</div>
		<div class="row center">
			<button
				type="button"
				class="btn primary"
				bind:this={nextButton}
				onclick={() => {
					advance();
				}}
			>
				{announcing !== undefined
					? 'Flip it'
					: isLast
						? `See all ${String(pack.length)}`
						: 'Next card'}
			</button>
			{#if !isLast}
				<button type="button" class="btn" onclick={skip}> Skip to all cards </button>
			{/if}
		</div>
	</div>
{:else}
	<div class="reveal">
		<h2>Your {pack.length} cards</h2>
		<div class="grid summary">
			{#each pack as card, index (index)}
				<CardSlot
					front={card.props.front}
					label={`Look at ${card.props.front.displayName}`}
					onclick={() => {
						detail = card.props;
					}}
				/>
			{/each}
		</div>
		<button
			type="button"
			class="btn primary"
			bind:this={addButton}
			disabled={isBusy}
			onclick={onadd}
		>
			Add to my collection
		</button>
	</div>
	{#if detail !== undefined}
		<PackCardDialog
			card={detail}
			onclose={() => {
				detail = undefined;
			}}
		/>
	{/if}
{/if}

<div class="sr-only" role="status">{heard}</div>

<style>
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	.reveal {
		overflow-x: clip;
	}
	.reveal > .row {
		position: relative;
		z-index: 3;
	}
	/* The card and the stack sit on top of each other, under the chips and buttons. */
	.spot {
		isolation: isolate;
	}
	.spot > .cardtap,
	.spot > .deck {
		grid-area: 1 / 1;
	}
	.cardtap {
		all: unset;
		display: grid;
		justify-items: center;
		z-index: 2;
		width: min(100%, 320px, 52vh);
		border-radius: 5cqw;
		cursor: pointer;
	}
	.cardtap :global(.big) {
		width: 100%;
	}
	.spot > :global(.leaving) {
		z-index: 3;
		pointer-events: none;
	}
	.deck {
		display: grid;
		z-index: 1;
		width: min(76%, 290px, 50vh);
		aspect-ratio: 5 / 7;
		cursor: pointer;
	}
	.deck > * {
		grid-area: 1 / 1;
	}
	.deckcard {
		position: relative;
		box-sizing: border-box;
		width: 100%;
		aspect-ratio: 5 / 7;
		border: 4px solid var(--card-paper);
		border-radius: 5% / 3.571%;
		background:
			radial-gradient(circle, rgb(255 255 255 / 0.2) 1.5px, transparent 2px) 0 0 / 12px 12px,
			linear-gradient(160deg, #1fa37a, #0b4f5c 55%, #2b1f7a);
		box-shadow: 0 6px 16px var(--card-shadow);
	}
	/* The tier effect: the glow sits behind the stack and the burst over it, both under the card. */
	.glowbox {
		position: relative;
		grid-area: 1 / 1;
		width: min(76%, 290px, 50vh);
		aspect-ratio: 5 / 7;
		pointer-events: none;
	}
	.glow,
	.burst {
		position: absolute;
		opacity: 0;
	}
	.glow {
		z-index: 0;
		border-radius: 50%;
	}
	.burst {
		z-index: 1;
	}
	.glowbox.rare .glow {
		inset: -14% -16%;
		background: radial-gradient(closest-side, #8fd3ff 35%, transparent);
	}
	.glowbox.rare .burst {
		inset: 0;
		border: 8px solid #d6f1ff;
		border-radius: 7% / 5%;
		box-shadow: 0 0 24px 8px #5cc8ff;
	}
	.glowbox.legend .glow {
		inset: -26% -30%;
		background: radial-gradient(closest-side, var(--booking) 30%, transparent);
	}
	.glowbox.legend .burst {
		inset: -35%;
		border-radius: 50%;
		background: radial-gradient(closest-side, #fff 10%, var(--booking) 45%, rgb(255 201 60 / 0));
	}
	.glowbox.icon .glow {
		inset: -20% -22%;
		background: conic-gradient(#ffd86b, #ff7ad9, #7ad7ff, #8dffa0, #ffd86b);
		filter: blur(18px);
	}
	.glowbox.icon .burst {
		inset: -45%;
		border-radius: 50%;
		mask-image: radial-gradient(closest-side, #000 35%, transparent);
		background:
			repeating-conic-gradient(rgb(255 255 255 / 0.95) 0 5deg, rgb(255 255 255 / 0) 5deg 14deg),
			conic-gradient(#ffd86b, #ff7ad9, #7ad7ff, #8dffa0, #ffd86b);
	}
	.deck.jumbo .deckcard {
		background:
			radial-gradient(circle, rgb(255 255 255 / 0.2) 1.5px, transparent 2px) 0 0 / 12px 12px,
			linear-gradient(160deg, #f0503c, #8a1f6b 55%, #2b1f7a);
	}
	.deckcard.f1 {
		transform: translateX(-5%) rotate(-12deg);
	}
	.deckcard.f2 {
		transform: translateX(5%) rotate(12deg);
	}
	.deckcard.f3 {
		transform: translate(-2%, 3%) rotate(-5deg);
	}
</style>
