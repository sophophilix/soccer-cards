<script lang="ts">
	import { resolve } from '$app/paths';
	import { installState } from '../lib/install/install-state.svelte.ts';
	import PacksView from './packs/PacksView.svelte';

	const canInstall = $derived(
		installState.status === 'can-prompt' || installState.status === 'ios-steps'
	);
</script>

<PacksView />

{#if canInstall}
	<p class="install-hint">
		Play it like an app: <a href="{resolve('/guide')}#install">
			add Ball Mastery to your home screen
		</a>.
	</p>
{/if}

<style>
	.install-hint {
		margin-top: 20px;
		color: var(--muted);
		font-size: 0.875rem;
	}
</style>
