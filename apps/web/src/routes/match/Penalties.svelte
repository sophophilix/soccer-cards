<!-- The penalty shoot-out panel: the score, whose kick it is, and a button for each corner. -->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { CORNERS } from '@soccer-cards/game';
	import type { Corner, ShootOut } from '@soccer-cards/game';
	import type { Sound } from '../../lib/sound/sound.svelte.ts';

	interface Props {
		readonly shootOut: ShootOut;
		readonly sound: Sound;
		readonly onPick: (corner: Corner) => void;
	}
	const { shootOut, sound, onPick }: Props = $props();

	const KICK_MS = 900;
	const REDUCED_MOTION_KICK_MS = 150;
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const LABELS: Record<Corner, string> = { left: 'Left', middle: 'Middle', right: 'Right' };

	let isShowingKick = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	const isOver = $derived(shootOut.status.kind === 'over');
	const ask = $derived(
		shootOut.status.kind === 'kicking' && shootOut.status.next === 'opponent'
			? 'Their kick. Pick where your keeper dives.'
			: 'Your kick. Pick where to shoot.'
	);

	function pick(corner: Corner): void {
		// A second tap while a kick is shown takes no kick.
		if (isShowingKick || isOver) return;
		isShowingKick = true;
		onPick(corner);
		timer = setTimeout(
			() => {
				isShowingKick = false;
			},
			reducedMotion ? REDUCED_MOTION_KICK_MS : KICK_MS
		);
	}

	// The shoot-out has its own noises, so the tune stops.
	onMount(() => {
		sound.stopMusic();
	});

	// Each new kick, from either side, makes a sound. A scored one cheers too.
	let heard = 0;
	$effect(() => {
		const { kicks } = shootOut;
		const latest = kicks.at(-1);
		if (latest === undefined || kicks.length <= heard) return;
		heard = kicks.length;
		// The sound module reads the switches. A flip must not replay a kick.
		untrack(() => {
			sound.play('kick');
			if (latest.outcome === 'goal') sound.play('goal');
		});
	});

	$effect(() => () => {
		clearTimeout(timer);
	});
</script>

<div class="pens">
	<h2>Penalty shoot-out</h2>
	<p class="score" data-testid="pens-score">{shootOut.score.player} – {shootOut.score.opponent}</p>
	{#if !isOver}<p>{ask}</p>{/if}
	<div class="row center">
		{#each CORNERS as corner (corner)}
			<button
				type="button"
				class="btn"
				aria-disabled={isShowingKick || isOver}
				onclick={() => {
					pick(corner);
				}}>{LABELS[corner]}</button
			>
		{/each}
	</div>
</div>

<style>
	.score {
		margin: 0;
		font: 800 italic clamp(34px, 10vw, 52px) / 1 var(--font-data);
		font-variant-numeric: tabular-nums;
	}
</style>
