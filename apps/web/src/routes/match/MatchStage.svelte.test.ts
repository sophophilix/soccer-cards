import { afterEach, expect, test, vi } from 'vitest';
import { tick } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { createRandom, takeKick } from '@soccer-cards/game';
import type { Moment, SideName } from '@soccer-cards/game';
import { aCardSet, aPlan, aState } from '../../lib/match/match-fixtures.ts';
import { startMatch, startPenalties } from '../../lib/match/play-match.ts';
import type { FinishedMatch, PlayedMatch } from '../../lib/match/play-match.ts';
import type { CommentaryList } from '../../lib/commentary/choose.ts';
import { aLead, aSecond } from '../../lib/commentary/commentary-fixtures.ts';
import type { Sound } from '../../lib/sound/sound.svelte.ts';
import { createSoundSettings } from '../../lib/sound/settings.svelte.ts';
import { createSound } from '../../lib/sound/sound.svelte.ts';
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
		stopMusic: () => log.push('stopMusic'),
		say: () => undefined,
		hush: () => undefined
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

test('a goal moment plays no cheer when it is shown', async () => {
	const sound = aFakeSound();
	const match = aMatchWith([aGoalFor('away', aMatchWith([]))]);
	const screen = await render(MatchStage, stageProps(match, sound));

	await expect.element(screen.getByTestId('score-ai'), { timeout: 5000 }).toHaveTextContent('1');

	expect(sound.log).toEqual(['play:whistle', 'startMusic', 'stopMusic', 'play:whistle']);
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
	const noop = (): undefined => undefined;
	const gain = {
		gain: { setValueAtTime: noop, linearRampToValueAtTime: noop },
		connect: noop,
		disconnect: noop
	};
	const oscillator = {
		type: 'sine' as OscillatorType,
		frequency: { setValueAtTime: noop },
		onended: null,
		connect: noop,
		disconnect: noop,
		start: noop,
		stop: noop
	};
	const context = {
		currentTime: 0,
		destination: {},
		state: 'running',
		resume: () => Promise.resolve(),
		createGain: () => gain,
		createOscillator: () => {
			started += 1;
			return oscillator;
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

/** A sound that writes down what it was asked to say and hush. */
function aTalkingSound(): Sound & { readonly said: string[]; readonly log: string[] } {
	const said: string[] = [];
	return {
		...aFakeSound(),
		said,
		say: (lead, second, options) =>
			said.push(`say:${lead},${second ?? '-'},${options?.cutIn === true ? 'cut' : 'wait'}`),
		hush: () => said.push('hush')
	};
}

const withText = <T extends { readonly id: string }>(line: T): T & { readonly text: string } => ({
	...line,
	text: `Words of ${line.id}.`
});
const COMMENTARY = {
	lines: [
		withText(aLead('kick', 'kickoff', 'calm')),
		withText(aLead('goal', 'goal', 'calm')),
		withText(aLead('save', 'save', 'calm')),
		withText(aLead('half', 'halftime', 'calm')),
		withText(aLead('full', 'fulltime', 'calm')),
		withText(aSecond('full2', 'fulltime', 'any'))
	]
} satisfies CommentaryList;
const talkingProps = (match: PlayedMatch, sound: Sound) => ({
	...stageProps(match, sound),
	commentary: COMMENTARY,
	commentarySeed: 3
});

test('kick-off says the kick-off lines after the whistle', async () => {
	const sound = aTalkingSound();
	await render(MatchStage, talkingProps(aMatchWith([aGoalFor('home', aMatchWith([]))]), sound));

	expect(sound.log.slice(0, 1)).toEqual(['play:whistle']);
	expect(sound.said[0]).toBe('say:kick,-,wait');
});

test('a goal moment cuts in with its lines when it is shown', async () => {
	const sound = aTalkingSound();
	const match = aMatchWith([aGoalFor('home', aMatchWith([]))]);
	const screen = await render(MatchStage, talkingProps(match, sound));

	await expect.element(screen.getByTestId('score-you'), { timeout: 5000 }).toHaveTextContent('1');

	expect(sound.said).toContain('say:goal,-,cut');
});

test('full time says the full time lines, then the second commentator', async () => {
	const sound = aTalkingSound();
	await render(MatchStage, talkingProps(aMatchWith([]), sound));

	expect(sound.said).toEqual(['say:kick,-,wait', 'say:full,full2,wait']);
});

test('skip hushes the commentary, then says the full time lines', async () => {
	const sound = aTalkingSound();
	const match = aMatchWith([aGoalFor('home', aMatchWith([])), aGoalFor('away', aMatchWith([]))]);
	const screen = await render(MatchStage, talkingProps(match, sound));

	await screen.getByRole('button', { name: 'Skip to full time' }).click();

	expect(sound.said.slice(-2)).toEqual(['hush', 'say:full,full2,wait']);
	expect(sound.said.filter((each) => each.startsWith('say:goal'))).toEqual([]);
});

test('leaving the screen hushes the commentary', async () => {
	const sound = aTalkingSound();
	const screen = await render(
		MatchStage,
		talkingProps(aMatchWith([aGoalFor('home', aMatchWith([]))]), sound)
	);

	await screen.unmount();

	expect(sound.said.at(-1)).toBe('hush');
});

test('the text shows each spoken line with its speaker, even with Sounds off', async () => {
	const sound = { ...aTalkingSound(), sounds: false };
	const played = aMatchWith([]);
	const match = aMatchWith([aGoalFor('home', played), aGoalFor('away', played)]);
	const screen = await render(MatchStage, talkingProps(match, sound));

	await expect.element(screen.getByText('Commentator: Words of kick.')).toBeVisible();
	await expect.element(screen.getByText('Commentator: Words of goal.')).toBeVisible();
	await screen.getByRole('button', { name: 'Skip to full time' }).click();
	await expect.element(screen.getByText('Commentator: Words of full.')).toBeVisible();
	await expect.element(screen.getByText('Second commentator: Words of full2.')).toBeVisible();
});

test('with no commentary list the match says nothing and adds no text', async () => {
	const sound = aTalkingSound();
	const screen = await render(MatchStage, stageProps(aMatchWith([]), sound));

	expect(sound.said).toEqual([]);
	await expect.element(screen.getByText('Commentator:')).not.toBeInTheDocument();
});

test.each([
	['goal', 'say:goal,-,cut'],
	['save', 'say:save,-,wait']
] as const)(
	'half time lines are said on their own before a first moment after 45 that is a %s',
	async (outcome, momentSay) => {
		const sound = aTalkingSound();
		const played = aMatchWith([]);
		const moment = { ...aGoalFor('home', played), minute: 50, outcome };
		const screen = await render(MatchStage, talkingProps(aMatchWith([moment]), sound));

		await expect.element(screen.getByText('Commentator: Words of half.')).toBeVisible();
		expect(sound.said).toEqual(['say:kick,-,wait', 'say:half,-,wait']);
		await expect.element(screen.getByTestId('clock'), { timeout: 5000 }).toHaveTextContent('FT');

		expect(sound.said.slice(0, 3)).toEqual(['say:kick,-,wait', 'say:half,-,wait', momentSay]);
	}
);

const KICK_LINES = {
	lines: [
		...COMMENTARY.lines,
		withText(aLead('pkg', 'pk-goal', 'calm')),
		withText(aLead('pks', 'pk-save', 'calm')),
		withText(aLead('pkm', 'pk-miss', 'calm'))
	]
} satisfies CommentaryList;
function aDrawnMatch(): PlayedMatch {
	const drawn = aMatchWith([]);
	return { ...drawn, result: { ...drawn.result, score: { home: 0, away: 0 } } };
}

/** The first seed whose first kick, to the left, ends this way. */
function seedForLeftKick(outcome: 'goal' | 'save'): number {
	const start = startPenalties(aDrawnMatch());
	if (start === undefined) throw new Error('the match is not drawn');
	for (let seed = 1; seed < 1000; seed += 1) {
		const kicked = takeKick(start, 'left', createRandom(seed));
		if (kicked.ok && kicked.value.kicks[0]?.outcome === outcome) return seed;
	}
	throw new Error(`no seed gives a ${outcome}`);
}

async function aShootOutWith(sound: Sound, commentary: typeof KICK_LINES | undefined) {
	const screen = await render(MatchStage, {
		...stageProps(aDrawnMatch(), sound),
		commentary,
		commentarySeed: 3
	});
	await expect.element(screen.getByRole('heading', { name: 'Penalty shoot-out' })).toBeVisible();
	return screen;
}

test.each([
	['goal', 'GOAL!', 'say:pkg,-,cut'],
	['save', 'SAVED!', 'say:pks,-,wait']
] as const)('a %s kick says its lines, and only a goal cuts in', async (outcome, word, said) => {
	kickSeed.value = seedForLeftKick(outcome);
	const sound = aTalkingSound();
	const screen = await aShootOutWith(sound, KICK_LINES);

	await screen.getByRole('button', { name: 'Left' }).click();

	await expect.element(screen.getByText(new RegExp(`You shoot left.*${word}`))).toBeVisible();
	expect(sound.said.at(-1)).toBe(said);
});

test('a kick says its lines after the kick sound', async () => {
	kickSeed.value = seedForLeftKick('goal');
	const order: string[] = [];
	const sound: Sound = {
		...aTalkingSound(),
		play: (name) => order.push(`play:${name}`),
		say: (lead) => order.push(`say:${lead}`)
	};
	const screen = await aShootOutWith(sound, KICK_LINES);
	order.length = 0;

	await screen.getByRole('button', { name: 'Left' }).click();

	await expect.element(screen.getByText(/You shoot left/)).toBeVisible();
	expect(order).toEqual(['play:kick', 'say:pkg']);
});

test('the log shows each kick line with its speaker, even with Sounds off', async () => {
	const sound = { ...aTalkingSound(), sounds: false };
	const screen = await aShootOutWith(sound, KICK_LINES);

	await screen.getByRole('button', { name: 'Left' }).click();

	await expect.element(screen.getByText(/Commentator: Words of pk[gsm]\./)).toBeVisible();
});

test('leaving the shoot-out hushes the commentary', async () => {
	const sound = aTalkingSound();
	const screen = await aShootOutWith(sound, KICK_LINES);

	await screen.unmount();

	expect(sound.said.at(-1)).toBe('hush');
});

test('a shoot-out with no commentary list says nothing and adds no text', async () => {
	const sound = aTalkingSound();
	const screen = await aShootOutWith(sound, undefined);

	await screen.getByRole('button', { name: 'Left' }).click();

	await expect.element(screen.getByText(/You shoot left/)).toBeVisible();
	expect(sound.said).toEqual([]);
	await expect.element(screen.getByText('Commentator:')).not.toBeInTheDocument();
});

function aVibrate(): ReturnType<typeof vi.fn> {
	const vibrate = vi.fn(() => true);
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

	expect(vibrate.mock.calls).toEqual([[[...BUZZ.goal]], [[...BUZZ.win]]]);
});

test('an away goal and a loss do not buzz', async () => {
	const vibrate = aVibrate();
	const match = aMatchWith([aGoalFor('away', aMatchWith([]))]);
	const screen = await render(MatchStage, stageProps(match, aFakeSound()));

	await expect.element(screen.getByTestId('clock'), { timeout: 5000 }).toHaveTextContent('FT');

	expect(vibrate).not.toHaveBeenCalled();
});

test('with Sounds off a goal does not buzz', async () => {
	const vibrate = aVibrate();
	const match = aMatchWith([aGoalFor('home', aMatchWith([]))]);
	const screen = await render(MatchStage, stageProps(match, { ...aFakeSound(), sounds: false }));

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
	expect(vibrate.mock.calls).toEqual([[[...BUZZ.win]]]);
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
	expect(vibrate.mock.calls.filter(([pattern]) => pattern.length === BUZZ.goal.length)).toEqual([
		[[...BUZZ.goal]]
	]);
});

test('a scored home penalty buzzes the goal', async () => {
	kickSeed.value = seedForLeftKick('goal');
	const vibrate = aVibrate();
	const screen = await aShootOutWith(aFakeSound(), undefined);

	await screen.getByRole('button', { name: 'Left' }).click();

	await expect.element(screen.getByText(/You shoot left/)).toBeVisible();
	expect(vibrate.mock.calls).toEqual([[[...BUZZ.goal]]]);
});
