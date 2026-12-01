<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** An `https` address from the published data. */
		href: string;
		children: Snippet;
	}

	const { href, children }: Props = $props();
</script>

<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- an outside address from the published data, never a route -->
<a {href} rel="noopener noreferrer">{@render children()}</a>
