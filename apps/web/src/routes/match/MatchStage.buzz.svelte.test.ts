import { afterEach, expect, test, vi } from 'vitest';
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

function aMatchWith(moments: readonly Moment[]): PlayedMatch {
	const started = startMatch(aState(), aCardSet(), aPlan(), createRandom(1), new Map());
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

/** A sound that does nothing, with the Sounds switch on. */
function aFakeSound(): Sound {
	return {
		music: true,
		sounds: true,
		listen: () => undefined,
		setMusic: () => undefined,
		setSounds: () => undefined,
		play: () => undefined,
		startMusic: () => undefined,
		stopMusic: () => undefined,
		say: () => undefined,
		hush: () => undefined
	};
}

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

function aDrawnMatch(): PlayedMatch {
	const drawn = aMatchWith([]);
	return { ...drawn, result: { ...drawn.result, score: { home: 0, away: 0 } } };
}

/** The first seed whose first kick, to the left, scores. */
function seedForLeftGoal(): number {
	const start = startPenalties(aDrawnMatch());
	if (start === undefined) throw new Error('the match is not drawn');
	for (let seed = 1; seed < 1000; seed += 1) {
		const kicked = takeKick(start, 'left', createRandom(seed));
		if (kicked.ok && kicked.value.kicks[0]?.outcome === 'goal') return seed;
	}
	throw new Error('no seed gives a goal');
}

function aVibrate() {
	const vibrate = vi.fn<(pattern: number[]) => boolean>(() => true);
	Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
	return vibrate;
}

afterEach(() => {
	Reflect.deleteProperty(navigator, 'vibrate');
});

test('a home goal buzzes the goal, then a win buzzes at full time', async () => {
	const vibrate = aVibrate();
	const match = aMatchWith([aGoalFor('home', aMatchWith([]))]);
	const screen = await render(MatchStage, stageProps(match, aFakeSound()));

	await expect.element(screen.getByTestId('clock'), { timeout: 5000 }).toHaveTextContent('FT');

	await expect.poll(() => vibrate.mock.calls).toEqual([[[...BUZZ.goal]], [[...BUZZ.win]]]);
});

test.each([
	['an away goal and a loss', 'away', true],
	['a home goal with Sounds off', 'home', false]
] as const)('%s do not buzz', async (_name, side, sounds) => {
	const vibrate = aVibrate();
	const match = aMatchWith([aGoalFor(side, aMatchWith([]))]);
	const screen = await render(MatchStage, stageProps(match, { ...aFakeSound(), sounds }));

	await expect.element(screen.getByTestId('clock'), { timeout: 5000 }).toHaveTextContent('FT');

	expect(vibrate).not.toHaveBeenCalled();
});

test('skipping to full time buzzes no goal, only the win', async () => {
	const vibrate = aVibrate();
	const played = aMatchWith([]);
	const match = aMatchWith([aGoalFor('home', played)]);
	const screen = await render(MatchStage, stageProps(match, aFakeSound()));

	await screen.getByRole('button', { name: 'Skip to full time' }).click();

	await expect.element(screen.getByTestId('score-you')).toHaveTextContent('1');
	await expect.poll(() => vibrate.mock.calls).toEqual([[[...BUZZ.win]]]);
});

test('a replay of a save does not buzz the goal again', async () => {
	const vibrate = aVibrate();
	const played = aMatchWith([]);
	const goal = aGoalFor('home', played);
	const save = { ...aGoalFor('away', played), minute: 20, outcome: 'save' } as Moment;
	const screen = await render(MatchStage, stageProps(aMatchWith([goal, save]), aFakeSound()));
	const replay = screen.getByRole('button', { name: 'Replay the save' });
	await expect.element(replay, { timeout: 5000 }).toBeEnabled();

	await replay.click();

	await expect.element(screen.getByTestId('clock'), { timeout: 8000 }).toHaveTextContent('FT');
	expect(vibrate.mock.calls.filter((call) => call[0].length === BUZZ.goal.length)).toEqual([
		[[...BUZZ.goal]]
	]);
});

test('a scored home penalty buzzes the goal', async () => {
	kickSeed.value = seedForLeftGoal();
	const vibrate = aVibrate();
	const screen = await render(MatchStage, stageProps(aDrawnMatch(), aFakeSound()));

	await screen.getByRole('button', { name: 'Left' }).click();

	await expect.element(screen.getByText(/You shoot left/)).toBeVisible();
	expect(vibrate.mock.calls).toEqual([[[...BUZZ.goal]]]);
});
