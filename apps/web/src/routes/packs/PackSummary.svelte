<!-- The summary of an opened pack: every card, and the button that adds them to the collection. -->
<script lang="ts">
	import type { CardId } from '@soccer-cards/game';
	import CardSlot from '../../lib/cards/CardSlot.svelte';
	import PackCardDialog from './PackCardDialog.svelte';
	import { dealChildrenIn } from '../../lib/ui/stagger.ts';
	import type { CardProps } from './card-props.ts';

	interface Props {
		/** The pack's cards with what each shows, the best last. */
		readonly pack: readonly { readonly id: CardId; readonly props: CardProps }[];
		readonly isBusy: boolean;
		readonly onadd: () => void;
		/** The summary's main control, so the parent can move focus to it. */
		addButton?: HTMLButtonElement | undefined;
		/** Deal the cards in. Off for a summary that was already there, such as after a reload. */
		readonly deal?: boolean;
	}
	let { pack, isBusy, onadd, addButton = $bindable(), deal = true }: Props = $props();

	// The summary card shown large, if any.
	let detail = $state<CardProps>();
</script>

<div class="reveal">
	<h2>Your {pack.length} cards</h2>
	<div class="grid summary" {@attach deal ? dealChildrenIn(':scope > *') : undefined}>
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
	<button type="button" class="btn primary" bind:this={addButton} disabled={isBusy} onclick={onadd}>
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

<style>
	.reveal {
		overflow-x: clip;
	}
</style>
