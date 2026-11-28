<script lang="ts">
	import type { Sound } from './sound.svelte.ts';

	interface Props {
		sound: Sound;
	}

	const { sound }: Props = $props();
	let isOpen = $state(false);
	let button: HTMLButtonElement | undefined;
	const label = $derived(sound.music || sound.sounds ? 'Sound on' : 'Sound off');

	// Reading the saved choices and waiting for the first tap both need the browser.
	$effect(() => {
		sound.listen();
	});

	function onkeydown(event: KeyboardEvent): void {
		if (event.key !== 'Escape' || !isOpen) return;
		isOpen = false;
		button?.focus();
	}
</script>

<div class="sound-toggle" {onkeydown} role="presentation">
	<button
		bind:this={button}
		type="button"
		class="btn"
		aria-expanded={isOpen}
		aria-controls="sound-switches"
		onclick={() => {
			isOpen = !isOpen;
		}}>{label}</button
	>
	{#if isOpen}
		<div id="sound-switches" class="switches">
			<label>
				<input
					type="checkbox"
					role="switch"
					checked={sound.music}
					onchange={(event) => {
						sound.setMusic(event.currentTarget.checked);
					}}
				/>
				Music
			</label>
			<label>
				<input
					type="checkbox"
					role="switch"
					checked={sound.sounds}
					onchange={(event) => {
						sound.setSounds(event.currentTarget.checked);
					}}
				/>
				Sounds
			</label>
		</div>
	{/if}
</div>

<style>
	.sound-toggle {
		position: relative;
		display: inline-block;
	}
	.switches {
		position: absolute;
		inset-inline-start: 0;
		z-index: 10;
		display: grid;
		gap: 0.5rem;
		min-width: max-content;
		margin-block-start: 0.25rem;
		padding: 0.75rem 1rem;
		border: 1px solid currentcolor;
		border-radius: 0.75rem;
		background: Canvas;
		color: CanvasText;
	}
	label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 44px;
	}
	input {
		width: 1.5rem;
		height: 1.5rem;
	}
</style>
