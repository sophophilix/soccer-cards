<script lang="ts">
	import type { InstallStatus } from './install-state.svelte.ts';

	interface Props {
		status: InstallStatus;
		onprompt: () => void;
	}

	const { status, onprompt }: Props = $props();
</script>

{#if status === 'can-prompt' || status === 'ios-steps'}
	<section id="install" class="install" aria-labelledby="install-title">
		<h2 id="install-title">Play it like an app</h2>
		<p>Add Soccer Cards to your home screen. It opens full screen and works with no internet.</p>
		{#if status === 'can-prompt'}
			<button type="button" class="btn primary" onclick={onprompt}>Add to home screen</button>
		{:else}
			<ol>
				<li>Tap the Share button in Safari.</li>
				<li>Tap "Add to Home Screen".</li>
			</ol>
			<p class="muted">The cards you saved in Safari don't move to the home-screen app.</p>
		{/if}
	</section>
{/if}

<style>
	.install {
		display: grid;
		justify-items: start;
		gap: 10px;
		margin-top: 28px;
	}

	ol {
		margin: 0;
		padding-left: 22px;
	}

	.btn {
		min-height: 44px;
	}
</style>
