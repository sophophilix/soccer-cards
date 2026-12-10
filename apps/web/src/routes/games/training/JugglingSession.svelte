<script lang="ts">
	import { onMount } from 'svelte';
	import { isJuggleOver, JUGGLE, startJuggle, stepJuggle, tapBall } from './juggling.ts';
	import type { SessionProps } from './training-sessions.ts';

	const { onFinish }: SessionProps = $props();

	const MS_PER_SECOND = 1000;

	let game = $state.raw(startJuggle());
	let frame: number | undefined;
	let last = 0;
	let isSlow = false;
	let isReported = false;

	function tick(now: number): void {
		frame = undefined;
		game = stepJuggle(game, (now - last) / MS_PER_SECOND, isSlow);
		last = now;
		if (isJuggleOver(game)) {
			if (!isReported) {
				isReported = true;
				onFinish(game.keeps);
			}
			return;
		}
		frame = requestAnimationFrame(tick);
	}

	function run(): void {
		if (frame !== undefined || isReported) return;
		last = performance.now();
		frame = requestAnimationFrame(tick);
	}

	function stop(): void {
		if (frame !== undefined) cancelAnimationFrame(frame);
		frame = undefined;
	}

	onMount(() => {
		isSlow = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		run();
		return stop;
	});

	function onVisibility(): void {
		if (document.visibilityState === 'hidden') stop();
		else run();
	}

	function onKeydown(event: KeyboardEvent): void {
		if (event.key !== ' ') return;
		event.preventDefault();
		if (!event.repeat) game = tapBall(game);
	}

	function onPointerdown(event: PointerEvent): void {
		event.preventDefault();
		game = tapBall(game);
	}

	function focusField(field: SVGSVGElement): void {
		field.focus({ preventScroll: true });
	}
</script>

<svelte:document onvisibilitychange={onVisibility} />

<div class="row"><span class="chip">Keeps {game.keeps} of {JUGGLE.max}</span></div>
<p class="muted" role="status" aria-live="polite">{game.say}</p>
<!-- The pitch is the control: a tap or Space keeps the ball up, as in the prototype. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<svg
	class="trfield"
	viewBox="0 0 300 220"
	tabindex="0"
	role="application"
	aria-label="Juggling. Tap, or press Space, when the ball is inside the white band."
	onkeydown={onKeydown}
	onpointerdown={onPointerdown}
	{@attach focusField}
>
	<rect x="0" y="0" width="300" height="220" fill="#2C9A52" />
	<rect x="0" y="150" width="300" height="70" fill="#34A85B" />
	<rect
		x="90"
		y={JUGGLE.hitFrom - 11}
		width="120"
		height={JUGGLE.hitTo - JUGGLE.hitFrom + 22}
		rx="10"
		fill="rgba(255,255,255,.2)"
		stroke="#fff"
		stroke-width="3"
		stroke-dasharray="6 5"
	/>
	<ellipse cx="150" cy="208" rx="26" ry="8" fill="#10231C" stroke="#fff" stroke-width="2" />
	<circle
		data-ball
		cx="150"
		cy={game.y.toFixed(1)}
		r="11"
		fill="#fff"
		stroke="#10231C"
		stroke-width="2.5"
	/>
</svg>
<p class="muted">
	Tap when the ball is in the white band. Too early or too late and it drops. With a keyboard: press
	Space. Ten keeps make a round.
</p>

<style>
	.trfield {
		width: 100%;
		max-width: 520px;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		border: 2px solid var(--fg);
		border-radius: 14px;
		background: #2c9a52;
		display: block;
		cursor: grab;
	}
	.trfield:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 3px;
	}
</style>
