import { expect, test, vi } from 'vitest';
import { tick } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { createRandom } from '@soccer-cards/game';
import type { Moment, SideName } from '@soccer-cards/game';
import { aCardSet, aPlan, aState } from '../../lib/match/match-fixtures.ts';
import { startMatch } from '../../lib/match/play-match.ts';
import type { FinishedMatch, PlayedMatch } from '../../lib/match/play-match.ts';
import type { Sound } from '../../lib/sound/sound.svelte.ts';
import { createSoundSettings } from '../../lib/sound/settings.svelte.ts';
import { createSound } from '../../lib/sound/sound.svelte.ts';
import MatchStage from './MatchStage.svelte';

function aMatchWith(moments: readonly Moment[]): PlayedMatch {
	const started = startMatch(aState(), aCardSet(), aPlan(), createRandom(1));
	if (!started.ok) throw new Error('the test match did not start');
	return { ...started.value, result: { ...started.value.result, moments } };
}

function aGoalFor(side: SideName, match: PlayedMatch): Moment {
	const { shooter, keeper } = match.result.moments[0] ?? {
		shooter: match.home.lineUp.lines.FW[0],
		keeper: match.home.lineUp.lines.GK[0]
	};
	return { minute: 10, side, ballWinner: shooter, shooter, keeper, outcome: 'goal' } as Moment;
}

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

const FINISHED: FinishedMatch = {
	state: aState(),
	coinsWon: 0,
	wentUp: false,
	saved: { ok: true }
};

test.each([
	['a win', 'home', 'You win!'],
	['a loss', 'away', 'The AI wins']
] as const)('the result panel is a status for %s', async (_name, side, heading) => {
	const played = aMatchWith([]);
	const match = aMatchWith([aGoalFor(side, played)]);
	const screen = await render(MatchStage, {
		match,
		cardSet: aCardSet(),
		faces: new Map(),
		coins: 0,
		finished: FINISHED,
		sound: aFakeSound(),
		onFullTime: () => undefined,
		onAgain: () => undefined
	});

	await screen.getByRole('button', { name: 'Skip to full time' }).click();

	await expect
		.element(screen.getByRole('status').getByRole('heading', { name: heading }))
		.toBeVisible();
});

test('the result panel is a status for a draw', async () => {
	const screen = await render(MatchStage, {
		match: aMatchWith([]),
		cardSet: aCardSet(),
		faces: new Map(),
		coins: 0,
		finished: undefined,
		sound: aFakeSound(),
		onFullTime: () => undefined,
		onAgain: () => undefined
	});

	await expect
		.element(screen.getByRole('status').getByRole('heading', { name: 'Full time' }))
		.toBeVisible();
});

function stageProps(match: PlayedMatch, sound: Sound) {
	return {
		match,
		cardSet: aCardSet(),
		faces: new Map(),
		coins: 0,
		finished: undefined,
		sound,
		onFullTime: () => undefined,
		onAgain: () => undefined
	};
}

test('kick-off plays a whistle and starts the music', async () => {
	const sound = aFakeSound();

	await render(MatchStage, stageProps(aMatchWith([aGoalFor('home', aMatchWith([]))]), sound));

	expect(sound.log).toEqual(['play:whistle', 'startMusic']);
});

test('a goal moment plays the goal sound when it is shown', async () => {
	const sound = aFakeSound();
	const match = aMatchWith([aGoalFor('away', aMatchWith([]))]);
	await render(MatchStage, stageProps(match, sound));

	await vi.waitFor(
		() => {
			expect(sound.log).toContain('play:goal');
		},
		{ timeout: 5000 }
	);

	expect(sound.log.slice(0, 3)).toEqual(['play:whistle', 'startMusic', 'play:goal']);
});

test('skip to full time stops the music and plays one whistle, with no goal sounds', async () => {
	const sound = aFakeSound();
	const played = aMatchWith([]);
	const match = aMatchWith([aGoalFor('home', played), aGoalFor('away', played)]);
	const screen = await render(MatchStage, stageProps(match, sound));

	await screen.getByRole('button', { name: 'Skip to full time' }).click();

	expect(sound.log).toEqual(['play:whistle', 'startMusic', 'stopMusic', 'play:whistle']);
});

test('flipping the switches after full time starts no tune and no whistle', async () => {
	let started = 0;
	const gain = {
		gain: { setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined },
		connect: () => undefined,
		disconnect: () => undefined
	};
	const context = {
		currentTime: 0,
		destination: {},
		state: 'running',
		resume: () => Promise.resolve(),
		createGain: () => gain,
		createOscillator: () => {
			started += 1;
			return {
				type: 'sine' as OscillatorType,
				frequency: { setValueAtTime: () => undefined },
				onended: null,
				connect: () => undefined,
				disconnect: () => undefined,
				start: () => undefined,
				stop: () => undefined
			};
		}
	};
	const input = new EventTarget();
	const sound = createSound({
		settings: createSoundSettings(() => undefined),
		createContext: () => context,
		input,
		page: { isHidden: () => false, events: new EventTarget() }
	});
	sound.listen();
	input.dispatchEvent(new Event('pointerdown'));
	await render(MatchStage, stageProps(aMatchWith([]), sound));
	const afterFullTime = started;

	sound.setMusic(false);
	sound.setMusic(true);
	sound.setSounds(false);
	sound.setSounds(true);
	await tick();

	expect(afterFullTime).toBeGreaterThan(0);
	expect(started).toBe(afterFullTime);
});

test('leaving the match stops the music', async () => {
	const sound = aFakeSound();
	const screen = await render(MatchStage, stageProps(aMatchWith([]), sound));
	sound.log.length = 0;

	await screen.unmount();

	expect(sound.log).toEqual(['stopMusic']);
});
