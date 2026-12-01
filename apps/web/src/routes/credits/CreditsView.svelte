<script lang="ts">
	import OutsideLink from './OutsideLink.svelte';
	import type { PhotoCredit, VoiceCredit } from './credit-lists.ts';
	import { soundName, sourceFileName, type SoundCredit } from './sound-credits.ts';

	interface Props {
		voices: VoiceCredit | undefined;
		sounds: readonly SoundCredit[];
		photos: readonly PhotoCredit[];
	}

	const { voices, sounds, photos }: Props = $props();
</script>

<h1>Credits and licences</h1>
<p class="muted">
	This page is for grown-ups. It names the people and programs behind the voices, music, sounds and
	photos, and the licence each one asks us to show.
</p>

<section>
	<h2 class="group-name">Voices</h2>
	{#if voices === undefined}
		<p class="muted">The game uses no voices.</p>
	{:else}
		<p>{voices.voices}</p>
		<ul>
			{#each voices.programs as program (program.sourceUri)}
				<li>
					<OutsideLink href={program.sourceUri}>{program.title}</OutsideLink>
					<span class="muted">{program.licenseCode}</span>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<section>
	<h2 class="group-name">Music and sounds</h2>
	{#if sounds.length === 0}
		<p class="muted">The game has no recorded sound.</p>
	{:else}
		<ul>
			{#each sounds as sound (sound.role)}
				<li>
					<strong>{soundName(sound.role)}</strong>
					<span class="muted"><span>{sound.author}</span> · <span>{sound.licenseCode}</span></span>
					<span class="muted">
						From Wikimedia Commons:
						<OutsideLink href={sound.sourceUri}>{sourceFileName(sound.sourceUri)}</OutsideLink>
					</span>
					{#if sound.changes !== undefined}
						<span class="muted"><span>Changes:</span> <span>{sound.changes}</span></span>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>

<section>
	<h2 class="group-name">Photos</h2>
	<ul aria-label="Photo credits">
		{#each photos as photo (photo.sourceUri + photo.playerName)}
			<li>
				<strong>{photo.playerName}</strong>
				<span class="muted"><span>{photo.author}</span> · <span>{photo.licenseCode}</span></span>
				<span class="muted">
					<OutsideLink href={photo.sourceUri}>{sourceFileName(photo.sourceUri)}</OutsideLink>
				</span>
				{#if photo.changes !== undefined}
					<span class="muted"><span>Changes:</span> <span>{photo.changes}</span></span>
				{/if}
			</li>
		{/each}
	</ul>
</section>

<style>
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		flex-direction: column;
		padding-block: 8px;
		overflow-wrap: anywhere;
	}
	.group-name {
		color: var(--muted);
		font: 800 15px/1.2 var(--font-data);
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}
</style>
