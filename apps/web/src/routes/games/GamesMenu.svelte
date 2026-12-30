<script lang="ts">
	import { resolve } from '$app/paths';
	import { popChildrenIn } from '../../lib/ui/stagger.ts';

	const GAMES = [
		{ name: 'Match', blurb: 'Pick your team and play a match against a rival.', path: '/match' },
		{
			name: 'Training',
			blurb: 'Train your favourite cards with short sessions.',
			path: '/games/training'
		},
		{
			name: 'Pairs',
			blurb: 'Turn two cards at a time. Find the pairs of the same player.',
			path: '/games/pairs'
		},
		{
			name: 'Transfer Trail',
			blurb: 'Put a player’s clubs in the order they joined them.',
			path: '/games/transfer-trail'
		},
		{
			name: 'Connections',
			blurb: 'Two players. Name a club they both played for.',
			path: '/games/connections'
		},
		{
			name: 'Guess the Club',
			blurb: 'Read a career with one club hidden. Pick the missing club.',
			path: '/games/guess-the-club'
		}
	] as const;
</script>

<h2>Play</h2>
<p class="muted">Pick a game. You win coins for playing. Nothing is ever taken away.</p>
<div class="gamelist" {@attach popChildrenIn('.gamebtn')}>
	{#each GAMES as game (game.path)}
		<a class="gamebtn" href={resolve(game.path)}>
			<b>{game.name}</b><span>{game.blurb}</span>
		</a>
	{/each}
</div>
