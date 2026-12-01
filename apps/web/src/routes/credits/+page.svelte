<script lang="ts">
	import CreditsView from './CreditsView.svelte';
	import { PHOTO_CREDITS, VOICE_CREDIT } from './credit-lists.ts';
	import { SOUND_CREDITS } from './sound-credits.ts';
</script>

<svelte:head>
	<title>Credits and licences · Soccer Cards</title>
</svelte:head>

<main>
	<CreditsView voices={VOICE_CREDIT} sounds={SOUND_CREDITS} photos={PHOTO_CREDITS} />
</main>
