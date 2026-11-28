import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { startShootOut } from '@soccer-cards/game';
import type { Kick, ShootOut } from '@soccer-cards/game';
import type { Sound } from '../../lib/sound/sound.svelte.ts';
import Penalties from './Penalties.svelte';

/** A sound that only writes down what it was asked to do. */
function aFakeSound(): Sound & { readonly log: string[] } {
	const log: string[] = [];
	return {
		log,
		music: true,
		sounds: true,
		listen: () => undefined,
		setMusic: () => undefined,
		setSounds: () => undefined,
		play: (name) => log.push(`play:${name}`),
		startMusic: () => log.push('startMusic'),
		stopMusic: () => log.push('stopMusic')
	};
}

const aKick = (outcome: Kick['outcome']): Kick => ({
	kicker: 'player',
	shot: 'left',
	dive: 'right',
	outcome
});
const after = (start: ShootOut, kicks: readonly Kick[]): ShootOut => ({ ...start, kicks });
const START = startShootOut({ player: 70, opponent: 80 });

test('the music stops when the penalties start', async () => {
	const sound = aFakeSound();

	await render(Penalties, { shootOut: START, sound, onPick: () => undefined });

	expect(sound.log).toEqual(['stopMusic']);
});

test('a scored kick plays the kick sound, then goal', async () => {
	const sound = aFakeSound();
	const screen = await render(Penalties, { shootOut: START, sound, onPick: () => undefined });

	await screen.rerender({ shootOut: after(START, [aKick('goal')]) });

	expect(sound.log).toEqual(['stopMusic', 'play:kick', 'play:goal']);
});

test('a saved kick plays only the kick sound', async () => {
	const sound = aFakeSound();
	const screen = await render(Penalties, { shootOut: START, sound, onPick: () => undefined });

	await screen.rerender({ shootOut: after(START, [aKick('save')]) });

	expect(sound.log).toEqual(['stopMusic', 'play:kick']);
});
