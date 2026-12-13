<script lang="ts">
	import { barPercent, coinsText, pointsHeading } from './training-words.ts';

	interface Props {
		readonly points: number;
		readonly message: string;
		readonly barPoints: number;
		readonly coins: number;
		readonly backLabel: string;
		readonly onAgain: () => void;
		readonly onBack: () => void;
	}
	const { points, message, barPoints, coins, backLabel, onAgain, onBack }: Props = $props();

	function focusHeading(heading: HTMLElement): void {
		heading.focus();
	}
</script>

<div class="empty">
	<h2 tabindex="-1" {@attach focusHeading}>{pointsHeading(points)}</h2>
	<p>{message}</p>
	<div class="meter" aria-hidden="true"><i style:width="{barPercent(barPoints)}%"></i></div>
	<p>{coinsText(coins)}</p>
	<div class="row center">
		<button type="button" class="btn primary" onclick={onAgain}>Another go</button>
		<button type="button" class="btn" onclick={onBack}>{backLabel}</button>
	</div>
</div>

<style>
	.meter {
		width: 100%;
		max-width: 320px;
	}
</style>
