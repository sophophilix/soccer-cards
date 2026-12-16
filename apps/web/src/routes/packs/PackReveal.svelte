<!-- The pack's reveal, one card at a time, and the summary of all its cards. -->
<script lang="ts">
	import type { CardId } from '@soccer-cards/game';
	import BigCard from '../../lib/cards/BigCard.svelte';
	import CardSlot from '../../lib/cards/CardSlot.svelte';
	import { TIER_NAMES } from '../../lib/cards/card-front.ts';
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

	// The summary card shown large, if any.
	let detail = $state<CardProps>();
	const current = $derived(pack[shown]);
	const isLast = $derived(shown >= pack.length - 1);
</script>

{#if current !== undefined}
	{@const copies = collection[current.id] ?? 0}
	{@const tier = current.props.front.tier}
	{@const isStar = tier === 'LEGEND' || tier === 'ICON'}
	<div class="reveal">
		<div class="row center">
			<span class="chip">Card {shown + 1} of {pack.length}</span>
			<span class={['chip', isStar && tier.toLowerCase()]}>{TIER_NAMES[tier]}</span>
			{#if copies > 0}
				<span class="chip">You have {copies}</span>
			{:else}
				<span class="chip new">New!</span>
			{/if}
		</div>
		{#key shown}
			<div class={['spot', isStar && tier.toLowerCase()]} data-testid="spot">
				<!-- A tap on the card moves on, as in the prototype. Keyboard and screen reader users
				     have the Next card button below, so the card itself is not a second control. -->
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<div
					class="cardtap"
					onclick={() => {
						onshow(shown + 1);
					}}
				>
					<BigCard front={current.props.front} arrive />
				</div>
			</div>
		{/key}
		<div class="row center">
			<button
				type="button"
				class="btn primary"
				bind:this={nextButton}
				onclick={() => {
					onshow(shown + 1);
				}}
			>
				{isLast ? `See all ${String(pack.length)}` : 'Next card'}
			</button>
			{#if !isLast}
				<button
					type="button"
					class="btn"
					onclick={() => {
						onshow(pack.length);
					}}
				>
					Skip to all cards
				</button>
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

<style>
	.cardtap {
		all: unset;
		display: grid;
		justify-items: center;
		width: min(100%, 320px, 52vh);
		border-radius: 5cqw;
		cursor: pointer;
	}
	.cardtap :global(.big) {
		width: 100%;
	}
</style>
