<script lang="ts">
	import type { Vec } from '@soccer-cards/game';

	interface Props {
		onMove: (direction: Vec) => void;
		onAction: (action: 'pass' | 'shoot' | 'switch') => void;
		onPause: () => void;
	}

	const { onMove, onAction, onPause }: Props = $props();

	const ACTIONS = [
		['Pass', 'pass'],
		['Shoot', 'shoot'],
		['Switch', 'switch']
	] as const;
	// A touch this close to the middle of the stick is a rest, not a push.
	const DEAD_ZONE = 0.2;
	let knob = $state<Vec>({ x: 0, y: 0 });

	function push(event: PointerEvent): void {
		const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const radius = box.width / 2;
		const x = (event.clientX - box.left - radius) / radius;
		const y = (event.clientY - box.top - radius) / radius;
		const length = Math.hypot(x, y);
		const scale = length > 1 ? 1 / length : 1;
		const next = length < DEAD_ZONE ? { x: 0, y: 0 } : { x: x * scale, y: y * scale };
		knob = { x: x * scale, y: y * scale };
		onMove(next);
	}

	function down(event: PointerEvent): void {
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			// Without capture the stick still follows moves that stay on it.
		}
		push(event);
	}

	function stop(): void {
		knob = { x: 0, y: 0 };
		onMove({ x: 0, y: 0 });
	}
</script>

<div class="controls">
	<div
		class="stick"
		role="group"
		aria-label="Move stick"
		onpointerdown={down}
		onpointermove={(event) => {
			if (event.buttons > 0 || event.pressure > 0) push(event);
		}}
		onpointerup={stop}
		onpointercancel={stop}
	>
		<i style:transform="translate({knob.x * 36}px, {knob.y * 36}px)"></i>
	</div>
	<div class="buttons">
		{#each ACTIONS as [label, action] (action)}
			<button
				class={['btn', action === 'shoot' && 'primary']}
				type="button"
				onclick={() => {
					onAction(action);
				}}
			>
				{label}
			</button>
		{/each}
		<button class="btn" type="button" onclick={onPause}>Pause</button>
	</div>
</div>

<style>
	.controls {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 16px;
		max-width: 520px;
		width: 100%;
		user-select: none;
		-webkit-user-select: none;
	}
	.stick {
		position: relative;
		flex: none;
		width: 128px;
		height: 128px;
		border-radius: var(--radius-pill);
		border: 3px solid var(--fg);
		background: color-mix(in srgb, var(--surface) 70%, transparent);
		touch-action: none;
	}
	.stick i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 56px;
		height: 56px;
		margin: -28px 0 0 -28px;
		border-radius: var(--radius-pill);
		background: var(--fg);
	}
	.buttons {
		display: grid;
		grid-template-columns: repeat(2, minmax(64px, 1fr));
		gap: 10px;
	}
	.buttons button {
		min-height: 56px;
		min-width: 64px;
		touch-action: manipulation;
	}
</style>
