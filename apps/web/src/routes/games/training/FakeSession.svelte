<script lang="ts">
	import type { SessionProps } from './training-sessions.ts';

	const { onFinish }: SessionProps = $props();
</script>

<button
	type="button"
	onclick={() => {
		onFinish(7);
	}}
>
	Score 7
</button>
