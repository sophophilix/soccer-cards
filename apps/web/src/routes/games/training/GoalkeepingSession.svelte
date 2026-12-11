<script lang="ts">
	import { createRandom } from '@soccer-cards/game';
	import { onMount } from 'svelte';
	import { randomSeed } from '../../../lib/packs/pack-session.ts';
	import {
		diveKeeper,
		isKeepOver,
		keyDirection,
		startKeep,
		stepKeep,
		swipeDirection
	} from './goalkeeping.ts';
	import type { DiveDirection } from './goalkeeping.ts';
	import type { SessionProps } from './training-sessions.ts';

	const { onFinish }: SessionProps = $props();

	const MS_PER_SECOND = 1000;
	const ROLL_STEPS = 1000;
	const TOTAL_SHOTS = 8;
	const REST = { x: 150, y: 150 };
	const ZONES = {
		left: { x: 80, y: 150 },
		right: { x: 220, y: 150 },
		up: { x: 150, y: 106 },
		down: { x: 150, y: 182 }
	} as const;
	const BALL_START_Y = 64;
	const DIVE_SECONDS = 0.3;
	const SLOW_DIVE_SECONDS = 0.7;
	const TILT_DEGREES = 70;

	let game = $state.raw(startKeep());
	let frame: number | undefined;
	let last = 0;
	let isSlow = $state(false);
	let isReported = false;
	let start: { id: number; x: number; y: number } | undefined;

	const random = createRandom(randomSeed());
	const roll = (): number => random.nextInt(0, ROLL_STEPS - 1) / ROLL_STEPS;

	function tick(now: number): void {
		frame = undefined;
		game = stepKeep(game, (now - last) / MS_PER_SECOND, isSlow, roll);
		last = now;
		if (isKeepOver(game)) {
			if (!isReported) {
				isReported = true;
				onFinish(game.saves);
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

	function dive(direction: DiveDirection): void {
		game = diveKeeper(game, direction);
	}

	function onPointerdown(event: PointerEvent): void {
		event.preventDefault();
		if (start || !event.isPrimary) return;
		start = { id: event.pointerId, x: event.clientX, y: event.clientY };
		try {
			(event.currentTarget as Element).setPointerCapture(event.pointerId);
		} catch {
			// The pointer has gone already; the swipe still ends on pointerup or pointercancel.
		}
	}

	function onPointermove(event: PointerEvent): void {
		if (start?.id !== event.pointerId) return;
		const direction = swipeDirection(event.clientX - start.x, event.clientY - start.y);
		if (direction === null) return;
		start = undefined;
		dive(direction);
	}

	function endSwipe(event: PointerEvent): void {
		if (start?.id === event.pointerId) start = undefined;
	}

	function onKeydown(event: KeyboardEvent): void {
		const direction = keyDirection(event.key);
		if (direction === null) return;
		event.preventDefault();
		if (!event.repeat) dive(direction);
	}

	const shown = $derived(Math.min(game.shots + 1, TOTAL_SHOTS));
	const keeper = $derived.by(() => {
		if (game.dive === null) return `translate(${String(REST.x)} ${String(REST.y)})`;
		const zone = ZONES[game.dive];
		const f = Math.min(1, game.diveT / (isSlow ? SLOW_DIVE_SECONDS : DIVE_SECONDS));
		const tilt = game.dive === 'left' ? -TILT_DEGREES : game.dive === 'right' ? TILT_DEGREES : 0;
		const x = REST.x + (zone.x - REST.x) * f;
		const y = REST.y + (zone.y - REST.y) * f;
		return `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(tilt * f).toFixed(0)})`;
	});
	const ball = $derived.by(() => {
		if (game.zone === null || game.phase === 'wait') return undefined;
		const target = ZONES[game.zone];
		const f = Math.min(1, game.t / game.flight);
		return {
			x: game.x0 + (target.x - game.x0) * f,
			y: BALL_START_Y + (target.y - BALL_START_Y) * f,
			r: 3 + 8 * f
		};
	});
</script>

<svelte:document onvisibilitychange={onVisibility} />

<span class="chip">Shot {shown} of {TOTAL_SHOTS} · Saves {game.saves}</span>
<p class="muted" role="status" aria-live="polite">{game.say}</p>
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<svg
	class="trfield"
	viewBox="0 0 300 220"
	tabindex="0"
	role="application"
	aria-label="Goalkeeping. Swipe left, right, up or down to dive at the shot. Or press the arrow keys."
	onkeydown={onKeydown}
	onpointerdown={onPointerdown}
	onpointermove={onPointermove}
	onpointerup={endSwipe}
	onpointercancel={endSwipe}
	{@attach (field: SVGSVGElement) => {
		field.focus({ preventScroll: true });
	}}
>
	<rect x="0" y="0" width="300" height="220" fill="#2C9A52" />
	<rect x="0" y="0" width="300" height="70" fill="#34A85B" />
	<rect x="50" y="90" width="200" height="102" fill="rgba(255,255,255,.14)" />
	<path
		d="M50 192 V90 H250 V192"
		fill="none"
		stroke="#fff"
		stroke-width="5"
		stroke-linejoin="round"
	/>
	<g data-testid="keeper" transform={keeper}>
		<circle cx="0" cy="-18" r="7" fill="#F5C542" stroke="#10231C" stroke-width="2" />
		<rect
			x="-11"
			y="-11"
			width="22"
			height="30"
			rx="7"
			fill="#E8391D"
			stroke="#10231C"
			stroke-width="2"
		/>
		<circle cx="-15" cy="-6" r="5" fill="#fff" stroke="#10231C" stroke-width="2" />
		<circle cx="15" cy="-6" r="5" fill="#fff" stroke="#10231C" stroke-width="2" />
	</g>
	{#if ball}
		<circle
			cx={ball.x.toFixed(1)}
			cy={ball.y.toFixed(1)}
			r={ball.r.toFixed(1)}
			fill="#fff"
			stroke="#10231C"
			stroke-width="2.5"
		/>
	{/if}
</svg>
<p class="muted">
	Watch where the ball goes, then swipe that way to dive. With a keyboard: the arrow keys dive.
	Each save is 1 point.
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
