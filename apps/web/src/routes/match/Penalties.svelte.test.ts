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
		buzz: true,
		listen: () => undefined,
		setMusic: () => undefined,
		setSounds: () => undefined,
		setBuzz: () => undefined,
		reload: () => undefined,
		play: (name) => log.push(`play:${name}`),
		startMusic: () => log.push('startMusic'),
		stopMusic: () => log.push('stopMusic'),
		say: () => undefined,
		hush: () => undefined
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

test.each([
	['scored', 'goal', ['stopMusic', 'play:kick']],
	['saved', 'save', ['stopMusic', 'play:kick']]
] as const)('the music stops, and a %s kick plays only the kick', async (_name, outcome, heard) => {
	const sound = aFakeSound();
	const screen = await render(Penalties, { shootOut: START, sound, onPick: () => undefined });

	await screen.rerender({ shootOut: after(START, [aKick(outcome)]) });

	expect(sound.log).toEqual(heard);
});
