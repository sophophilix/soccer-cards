<script lang="ts">
	import { showCoins } from './coin-motion.ts';

	interface Props {
		coins: number;
	}

	const { coins }: Props = $props();
	const label = $derived(`${String(coins)} ${coins === 1 ? 'coin' : 'coins'}`);
	let box = $state<HTMLElement>();
	let roll = $state<HTMLElement>();
	// The number on show now, so a change that comes mid-roll starts from it.
	let shown: number | null = null;

	$effect(() => {
		if (!box || !roll) return;
		showCoins(box, roll, shown, coins);
		shown = coins;
	});
</script>

<!-- The rolled digits are hidden from a screen reader, which hears the final number once. -->
<span class="coins" aria-live="polite" bind:this={box}>
	<span class="coin" aria-hidden="true"></span>
	<span class="coinroll" aria-hidden="true" bind:this={roll}></span>
	<span aria-hidden="true">{coins === 1 ? 'coin' : 'coins'}</span>
	<span class="sr-only">{label}</span>
</span>

<style>
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
