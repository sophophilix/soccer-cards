<script lang="ts">
	import { createRandom } from '@soccer-cards/game';
	import { onMount } from 'svelte';
	import { prefersStill } from '../../../lib/ui/motion.ts';
	import { randomSeed } from '../../../lib/packs/pack-session.ts';
	import {
		aimBy,
		isOnBall,
		isShootOver,
		releaseShot,
		SHOOT,
		startCharge,
		startShoot,
		stepShoot,
		swipeShot,
		takeShot
	} from './shooting.ts';
	import type { SessionProps } from './training-sessions.ts';

	const { onFinish }: SessionProps = $props();

	const MS_PER_SECOND = 1000;
	const FIELD_WIDTH = 300;
	const FIELD_HEIGHT = 220;
	const AIM_KEY_STEP = 0.1;
	const PERCENT = 100;
	const ROLL_STEPS = 1000;
	let game = $state.raw(startShoot());
	let frame: number | undefined;
	let last = 0;
	let isSlow = $state(false);
	let isReported = false;
	let field: SVGSVGElement | undefined;
	let touch: { id: number; x: number; y: number; at: number } | undefined;

	const random = createRandom(randomSeed());
	const roll = (): number => random.nextInt(0, ROLL_STEPS - 1) / ROLL_STEPS;

	function tick(now: number): void {
		frame = undefined;
		game = stepShoot(game, (now - last) / MS_PER_SECOND, isSlow);
		last = now;
		if (isShootOver(game)) {
			if (!isReported) {
				isReported = true;
				onFinish(game.goals);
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
		isSlow = prefersStill();
		run();
		return stop;
	});

	function onVisibility(): void {
		if (document.visibilityState === 'hidden') stop();
		else run();
	}

	function fieldPoint(field: Element, clientX: number, clientY: number): { x: number; y: number } {
		const box = field.getBoundingClientRect();
		return {
			x: ((clientX - box.left) / box.width) * FIELD_WIDTH,
			y: ((clientY - box.top) / box.height) * FIELD_HEIGHT
		};
	}

	function onPointerdown(event: PointerEvent): void {
		event.preventDefault();
		if (touch || !event.isPrimary || game.phase !== 'ready') return;
		if (!field) return;
		const point = fieldPoint(field, event.clientX, event.clientY);
		if (!isOnBall(point.x, point.y)) return;
		touch = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp };
		try {
			field.setPointerCapture(event.pointerId);
		} catch {
			// The pointer has gone already; the swipe still ends on pointerup or pointercancel.
		}
	}

	function onPointerup(event: PointerEvent): void {
		if (touch?.id !== event.pointerId) return;
		const { x, y, at } = touch;
		touch = undefined;
		const { aim, power } = swipeShot(event.clientX - x, event.clientY - y, event.timeStamp - at);
		game = takeShot(game, { aim, power, roll: roll(), isSlow });
	}

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'ArrowLeft') game = aimBy(game, -AIM_KEY_STEP);
		else if (event.key === 'ArrowRight') game = aimBy(game, AIM_KEY_STEP);
		else if (event.key === ' ') game = event.repeat ? game : startCharge(game);
		else return;
		event.preventDefault();
	}

	function onKeyup(event: KeyboardEvent): void {
		if (event.key !== ' ') return;
		event.preventDefault();
		game = releaseShot(game, { roll: roll(), isSlow });
	}

	const shown = $derived(Math.min(game.shots + 1, SHOOT.shots));
	const ball = $derived.by(() => {
		const flight = game.flight;
		if (!flight) return { x: SHOOT.ballX, y: SHOOT.ballY, r: 9 };
		const f = Math.min(1, flight.t / flight.seconds);
		return {
			x: SHOOT.ballX + (flight.targetX - SHOOT.ballX) * f,
			y: SHOOT.ballY + (SHOOT.goalY - 6 - SHOOT.ballY) * f,
			r: 9 - 3 * f
		};
	});
</script>

<svelte:document onvisibilitychange={onVisibility} />

<span class="chip">Shot {shown} of {SHOOT.shots} · Goals {game.goals}</span>
<p class="muted" role="status" aria-live="polite">{game.say}</p>
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<svg
	bind:this={field}
	class="trfield"
	viewBox="0 0 300 220"
	tabindex="0"
	role="application"
	aria-label="Shooting. Swipe from the ball towards the goal. Or press left and right to aim, hold Space for power, and let go to shoot."
	onkeydown={onKeydown}
	onkeyup={onKeyup}
	onpointerdown={onPointerdown}
	onpointerup={onPointerup}
	onpointercancel={() => {
		touch = undefined;
	}}
	{@attach (field: SVGSVGElement) => {
		field.focus({ preventScroll: true });
	}}
>
	<rect x="0" y="0" width="300" height="220" fill="#2C9A52" />
	<rect x="0" y="100" width="300" height="30" fill="#34A85B" />
	<rect x="0" y="160" width="300" height="30" fill="#34A85B" />
	<rect x="76" y="20" width="148" height="44" fill="rgba(255,255,255,.18)" />
	<path
		d="M80 64 V28 H220 V64"
		fill="none"
		stroke="#fff"
		stroke-width="4"
		stroke-linejoin="round"
	/>
	<g data-keeper transform="translate({game.keeperX.toFixed(1)} {SHOOT.keeperY})">
		<circle cx="0" cy="-8" r="6" fill="#F5C542" stroke="#10231C" stroke-width="2" />
		<rect
			x="-10"
			y="-2"
			width="20"
			height="14"
			rx="5"
			fill="#E8391D"
			stroke="#10231C"
			stroke-width="2"
		/>
	</g>
	{#if game.phase === 'ready'}
		<line
			x1="150"
			y1="170"
			x2={(SHOOT.ballX + game.aim * SHOOT.aimReach).toFixed(1)}
			y2="70"
			stroke="#fff"
			stroke-width="2"
			stroke-dasharray="4 5"
			opacity=".7"
		/>
	{/if}
	<circle
		data-ball
		cx={ball.x.toFixed(1)}
		cy={ball.y.toFixed(1)}
		r={ball.r.toFixed(1)}
		fill="#fff"
		stroke="#10231C"
		stroke-width="2.5"
	/>
</svg>
<div
	class="power"
	role="progressbar"
	aria-label="Power"
	aria-valuemin="0"
	aria-valuemax="100"
	aria-valuenow={Math.round(game.power * PERCENT)}
>
	<span style:width="{Math.round(game.power * PERCENT)}%"></span>
</div>
<p class="muted">
	Swipe from the ball towards the goal. A longer, quicker swipe is a harder shot. With a keyboard:
	left and right aim, hold Space for power, let go to shoot.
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
	.power {
		width: 100%;
		max-width: 520px;
		height: 10px;
		margin-top: 8px;
		border: 2px solid var(--fg);
		border-radius: 8px;
		overflow: hidden;
	}
	.power span {
		display: block;
		height: 100%;
		background: var(--focus);
	}
</style>
