<script lang="ts">
	import { PITCH_LENGTH, PITCH_WIDTH } from '@soccer-cards/game';
	import type { PitchState, SurnameBook } from '@soccer-cards/game';
	import { GOAL_DEPTH, drawPitch } from './draw.ts';
	import type { PitchCanvas } from './draw.ts';

	interface Props {
		pitch: PitchState;
		names: SurnameBook;
		controlled: number | null;
		/** Finds the 2D context. A test passes its own. */
		contextOf?: (canvas: HTMLCanvasElement) => PitchCanvas | null;
	}

	const ASPECT = (PITCH_LENGTH + 2 * GOAL_DEPTH) / PITCH_WIDTH;
	const LABEL = 'Pitch. You attack the right goal. The text below says what happens.';

	let { pitch, names, controlled, contextOf = (c) => c.getContext('2d') }: Props = $props();

	let canvas = $state<HTMLCanvasElement>();
	let hasContext = $state(true);
	let resizes = $state(0);

	function paletteOf(element: HTMLElement) {
		const css = getComputedStyle(element);
		const token = (name: string): string => css.getPropertyValue(name).trim();
		return {
			ink: token('--card-ink'),
			home: token('--accent'),
			away: token('--def'),
			keeper: token('--booking'),
			paper: token('--card-paper'),
			grass: token('--ctrl')
		};
	}

	$effect(() => {
		if (canvas === undefined) return;
		const watcher = new ResizeObserver(() => (resizes += 1));
		watcher.observe(canvas);
		return () => {
			watcher.disconnect();
		};
	});
	// Each run cancels its predecessor's frame, so a late frame draws only the newest state.
	$effect(() => {
		const target = canvas;
		if (target === undefined) return;
		const g = contextOf(target);
		hasContext = g !== null;
		if (g === null) return;
		const newest = { pitch, names, controlled, resizes };
		const frame = requestAnimationFrame(() => {
			const widthPx = Math.round(target.clientWidth * (window.devicePixelRatio || 1));
			if (widthPx === 0) return;
			const heightPx = Math.round(widthPx / ASPECT);
			if (target.width !== widthPx || target.height !== heightPx) {
				target.width = widthPx;
				target.height = heightPx;
			}
			const palette = paletteOf(target);
			drawPitch(g, newest.pitch, { widthPx, heightPx, ...newest, palette });
		});
		return () => {
			cancelAnimationFrame(frame);
		};
	});
</script>

<canvas bind:this={canvas} width="800" height="480" aria-label={LABEL} hidden={!hasContext}
></canvas>
{#if !hasContext}
	<p class="m-0 font-body text-fg">This browser cannot show the live match.</p>
{/if}

<style>
	canvas {
		display: block;
		width: 100%;
		aspect-ratio: 106 / 60;
		border-radius: var(--radius-panel);
		background: var(--ctrl);
	}
</style>
