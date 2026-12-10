<script lang="ts">
	import type { SessionProps } from './training-sessions.ts';

	const { onFinish }: SessionProps = $props();
</script>

<button
	type="button"
	onclick={() => {
		onFinish(1);
	}}
>
	Score 1
</button>
<button
	type="button"
	onclick={() => {
		onFinish(7);
	}}
>
	Score 7
</button>
<button
	type="button"
	onclick={() => {
		onFinish(11);
	}}
>
	Score 11
</button>
<button
	type="button"
	onclick={() => {
		onFinish(7);
		onFinish(7);
	}}
>
	Score 7 twice
</button>
