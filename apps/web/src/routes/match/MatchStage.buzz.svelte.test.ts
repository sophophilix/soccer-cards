import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createRandom, takeKick } from '@soccer-cards/game';
import type { Moment, SideName } from '@soccer-cards/game';
import { aCardSet, aPlan, aState } from '../../lib/match/match-fixtures.ts';
import { startMatch, startPenalties } from '../../lib/match/play-match.ts';
import type { PlayedMatch } from '../../lib/match/play-match.ts';
import type { Sound } from '../../lib/sound/sound.svelte.ts';
import { BUZZ } from '../../lib/ui/haptics.ts';
import MatchStage from './MatchStage.svelte';

const kickSeed = vi.hoisted(() => ({ value: 1 }));
vi.mock('../../lib/packs/pack-session.ts', async (original) => ({
	...(await original<typeof import('../../lib/packs/pack-session.ts')>()),
	randomSeed: () => kickSeed.value
}));

const vibrate = vi.fn<(pattern: number[]) => boolean>(() => true);
beforeEach(() => {
	Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
});
afterEach(() => {
	vibrate.mockClear();
	Reflect.deleteProperty(navigator, 'vibrate');
});

function aMatchWith(moments: readonly Moment[]): PlayedMatch {
	const started = startMatch(aState(), aCardSet(), aPlan(), createRandom(1), new Map());
	if (!started.ok) throw new Error('the test match did not start');
	return { ...started.value, result: { ...started.value.result, moments } };
}

function aMoment(side: SideName, outcome: Moment['outcome'], minute = 10): Moment {
	const { lines } = aMatchWith([]).home.lineUp;
	const shooter = lines.FW[0];
	return { minute, side, ballWinner: shooter, shooter, keeper: lines.GK[0], outcome } as Moment;
}

function stageProps(match: PlayedMatch, sounds = true) {
	const noop = () => undefined;
	const sound = { music: true, sounds, listen: noop, setMusic: noop, setSounds: noop, play: noop };
	return {
		match,
		cardSet: aCardSet(),
		faces: new Map(),
		coins: 0,
		finished: undefined,
		sound: { ...sound, startMusic: noop, stopMusic: noop, say: noop, hush: noop } satisfies Sound,
		onFullTime: noop,
		onAgain: noop
	};
}

test('a home goal buzzes the goal, then the win at full time', async () => {
	const screen = await render(MatchStage, stageProps(aMatchWith([aMoment('home', 'goal')])));

	await expect.element(screen.getByTestId('clock'), { timeout: 5000 }).toHaveTextContent('FT');

	await expect.poll(() => vibrate.mock.calls).toEqual([[[...BUZZ.goal]], [[...BUZZ.win]]]);
});

test.each([
	['an away goal and a loss', 'away', true],
	['a home goal with Sounds off', 'home', false]
] as const)('%s do not buzz', async (_name, side, sounds) => {
	const match = aMatchWith([aMoment(side, 'goal')]);
	const screen = await render(MatchStage, stageProps(match, sounds));

	await expect.element(screen.getByTestId('clock'), { timeout: 5000 }).toHaveTextContent('FT');

	expect(vibrate).not.toHaveBeenCalled();
});

test('skipping to full time buzzes no goal, only the win', async () => {
	const screen = await render(MatchStage, stageProps(aMatchWith([aMoment('home', 'goal')])));

	await screen.getByRole('button', { name: 'Skip to full time' }).click();

	await expect.poll(() => vibrate.mock.calls).toEqual([[[...BUZZ.win]]]);
});

test('a replay of a save does not buzz the goal again', async () => {
	const match = aMatchWith([aMoment('home', 'goal'), aMoment('away', 'save', 20)]);
	const screen = await render(MatchStage, stageProps(match));
	const replay = screen.getByRole('button', { name: 'Replay the save' });
	await expect.element(replay, { timeout: 5000 }).toBeEnabled();

	await replay.click();

	await expect.element(screen.getByTestId('clock'), { timeout: 8000 }).toHaveTextContent('FT');
	await expect.poll(() => vibrate.mock.calls).toEqual([[[...BUZZ.goal]], [[...BUZZ.win]]]);
});

test('a scored home penalty buzzes the goal', async () => {
	const drawn = aMatchWith([]);
	const match = { ...drawn, result: { ...drawn.result, score: { home: 0, away: 0 } } };
	const start = startPenalties(match);
	const seeds = Array.from({ length: 1000 }, (_, index) => index + 1);
	kickSeed.value =
		seeds.find((seed) => {
			const kicked = start && takeKick(start, 'left', createRandom(seed));
			return kicked?.ok === true && kicked.value.kicks[0]?.outcome === 'goal';
		}) ?? 0;
	const screen = await render(MatchStage, stageProps(match));

	await screen.getByRole('button', { name: 'Left' }).click();

	await expect.element(screen.getByText(/You shoot left/)).toBeVisible();
	expect(vibrate.mock.calls).toEqual([[[...BUZZ.goal]]]);
});
