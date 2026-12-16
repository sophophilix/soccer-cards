<script lang="ts">
	import { resolve } from '$app/paths';
	import { popChildrenIn } from '../../lib/ui/stagger.ts';

	const GAMES = [
		{
			name: 'Pairs',
			blurb: 'Turn two cards at a time. Find the pairs of the same player.',
			slug: 'pairs'
		},
		{
			name: 'Transfer Trail',
			blurb: 'Put a player’s clubs in the order they joined them.',
			slug: 'transfer-trail'
		},
		{
			name: 'Connections',
			blurb: 'Two players. Name a club they both played for.',
			slug: 'connections'
		},
		{
			name: 'Guess the Club',
			blurb: 'Read a career with one club hidden. Pick the missing club.',
			slug: 'guess-the-club'
		},
		{
			name: 'Training',
			blurb: 'Train your favourite cards with short sessions.',
			slug: 'training'
		}
	] as const;
</script>

<h2>Games</h2>
<p class="muted">Pick a game. You win coins for playing. Nothing is ever taken away.</p>
<div class="gamelist" {@attach popChildrenIn('.gamebtn')}>
	{#each GAMES as game (game.slug)}
		<a class="gamebtn" href={resolve(`/games/${game.slug}`)}>
			<b>{game.name}</b><span>{game.blurb}</span>
		</a>
	{/each}
</div>
