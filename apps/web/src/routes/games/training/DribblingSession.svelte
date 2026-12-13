<script lang="ts">
	import { createRandom } from '@soccer-cards/game';
	import { onMount } from 'svelte';
	import { randomSeed } from '../../../lib/packs/pack-session.ts';
	import {
		cameraTop,
		DRIBBLE,
		holdFinger,
		isDribbleOver,
		letGo,
		liftFinger,
		moveFinger,
		pressKey,
		startDribble,
		stepDribble
	} from './dribbling.ts';
	import type { DribbleKey, WindowPoint } from './dribbling.ts';
	import type { SessionProps } from './training-sessions.ts';

	const { onFinish }: SessionProps = $props();

	const MS_PER_SECOND = 1000;
	const KEYS: readonly string[] = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
	const isRunKey = (name: string): name is DribbleKey => KEYS.includes(name);

	let game = $state.raw(startDribble(createRandom(randomSeed())));
	let frame: number | undefined;
	let last = 0;
	let isSlow = false;
	let isReported = false;

	function tick(now: number): void {
		frame = undefined;
		game = stepDribble(game, (now - last) / MS_PER_SECOND, isSlow);
		last = now;
		if (isDribbleOver(game)) {
			if (!isReported) {
				isReported = true;
				onFinish(game.passed);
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

	function release(): void {
		game = letGo(game);
	}

	function onVisibility(): void {
		if (document.visibilityState === 'hidden') {
			stop();
			release();
		} else run();
	}

	function windowPoint(event: PointerEvent): WindowPoint | null {
		const box = (event.currentTarget as Element).getBoundingClientRect();
		const x = ((event.clientX - box.left) / box.width) * DRIBBLE.width;
		const y = ((event.clientY - box.top) / box.height) * DRIBBLE.view;
		const isInside = x >= 0 && x <= DRIBBLE.width && y >= 0 && y <= DRIBBLE.view;
		return isInside ? { x, y } : null;
	}

	function onPointerdown(event: PointerEvent): void {
		event.preventDefault();
		if (!event.isPrimary) return;
		game = holdFinger(game, event.pointerId, windowPoint(event));
		try {
			(event.currentTarget as Element).setPointerCapture(event.pointerId);
		} catch {
			// The pointer has gone already; the finger still ends on pointerup or pointercancel.
		}
	}

	function onPointermove(event: PointerEvent): void {
		game = moveFinger(game, event.pointerId, windowPoint(event));
	}

	function onPointerend(event: PointerEvent): void {
		game = liftFinger(game, event.pointerId);
	}

	function onKeydown(event: KeyboardEvent): void {
		if (!isRunKey(event.key)) return;
		event.preventDefault();
		if (!event.repeat) game = pressKey(game, event.key, true);
	}

	function onKeyup(event: KeyboardEvent): void {
		if (!isRunKey(event.key)) return;
		event.preventDefault();
		game = pressKey(game, event.key, false);
	}

	const top = $derived(cameraTop(game));
</script>

<svelte:document onvisibilitychange={onVisibility} />
<svelte:window onblur={release} />

<span class="chip">Cones {game.passed} of {DRIBBLE.cones}</span>
<p class="muted" role="status" aria-live="polite">{game.say}</p>
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<svg
	class="trfield"
	viewBox="0 0 {DRIBBLE.width} {DRIBBLE.view}"
	tabindex="0"
	role="application"
	aria-label="Dribbling. Hold a finger to run towards it, and slide to steer round the cones. Or hold the arrow keys."
	onkeydown={onKeydown}
	onkeyup={onKeyup}
	onpointerdown={onPointerdown}
	onpointermove={onPointermove}
	onpointerup={onPointerend}
	onpointercancel={onPointerend}
	{@attach (field: SVGSVGElement) => {
		field.focus({ preventScroll: true });
	}}
>
	<rect x="0" y="0" width={DRIBBLE.width} height={DRIBBLE.view} fill="#2C9A52" />
	<g transform="translate(0 {(-top).toFixed(1)})">
		<rect x="0" y="0" width={DRIBBLE.width} height="60" fill="#34A85B" />
		<line x1="0" y1="30" x2={DRIBBLE.width} y2="30" stroke="#fff" stroke-width="4" />
		{#each game.cones as cone, n (n)}
			<path
				d="M{cone.x - DRIBBLE.coneRadius} {cone.y + DRIBBLE.coneRadius} L{cone.x} {cone.y -
					DRIBBLE.coneRadius} L{cone.x + DRIBBLE.coneRadius} {cone.y + DRIBBLE.coneRadius} Z"
				fill={cone.isHit ? '#E8391D' : '#F28C28'}
				stroke="#10231C"
				stroke-width="2"
			/>
		{/each}
		<g data-testid="player" transform="translate({game.x.toFixed(1)} {game.y.toFixed(1)})">
			<circle r={DRIBBLE.playerRadius} fill="#E8391D" stroke="#10231C" stroke-width="2" />
			<circle cx="0" cy="-11" r="4" fill="#fff" stroke="#10231C" stroke-width="2" />
		</g>
	</g>
</svg>
<p class="muted">
	Hold your finger where you want to run, and slide it round the cones. With a keyboard, hold the
	arrow keys. Each cone passed is 1 point. A touched cone ends the round.
</p>

<style>
	.trfield {
		width: 100%;
		max-width: 520px;
		touch-action: none;
		user-select: none;
		border: 2px solid var(--fg);
		border-radius: 14px;
		background: #2c9a52;
		display: block;
	}
	.trfield:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 3px;
	}
</style>
