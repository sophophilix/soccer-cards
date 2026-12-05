import { expect, test } from 'vitest';
import { tick } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { createRandom } from '@soccer-cards/game';
import type { Moment, SideName } from '@soccer-cards/game';
import { aCardSet, aPlan, aState } from '../../lib/match/match-fixtures.ts';
import { startMatch } from '../../lib/match/play-match.ts';
import type { FinishedMatch, PlayedMatch } from '../../lib/match/play-match.ts';
import type { CommentaryList } from '../../lib/commentary/choose.ts';
import { aLead, aSecond } from '../../lib/commentary/commentary-fixtures.ts';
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
const KICK_SAY: Record<string, string> = {
	'GOAL!': 'say:pkg,',
	'SAVED!': 'say:pks,',
	'over the bar!': 'say:pkm,'
};

/** A level match, so it goes to penalties, with the lines for the kicks. */
async function aShootOutWith(sound: Sound, commentary: typeof KICK_LINES | undefined) {
	const drawn = aMatchWith([]);
	const match = { ...drawn, result: { ...drawn.result, score: { home: 0, away: 0 } } };
	const screen = await render(MatchStage, {
		...stageProps(match, sound),
		commentary,
		commentarySeed: 3
	});
	await expect.element(screen.getByRole('heading', { name: 'Penalty shoot-out' })).toBeVisible();
	return screen;
}

test('a kick says the lines for its outcome, and a goal cuts in', async () => {
	const sound = aTalkingSound();
	const screen = await aShootOutWith(sound, KICK_LINES);

	await screen.getByRole('button', { name: 'Left' }).click();

	const kickText = screen.getByText(/You shoot left/);
	await expect.element(kickText).toBeVisible();
	const outcome = Object.keys(KICK_SAY).find((each) =>
		kickText.element().textContent.includes(each)
	);
	const spoken = sound.said.at(-1) ?? '';
	expect(spoken.startsWith(KICK_SAY[outcome ?? ''] ?? 'no outcome')).toBe(true);
	expect(spoken.endsWith(outcome === 'GOAL!' ? ',cut' : ',wait')).toBe(true);
});

test('a kick says its lines after the kick sound', async () => {
	const sound = aTalkingSound();
	const screen = await aShootOutWith(sound, KICK_LINES);
	const before = sound.log.length;
	sound.said.length = 0;

	await screen.getByRole('button', { name: 'Left' }).click();

	await expect.element(screen.getByText(/You shoot left/)).toBeVisible();
	expect(sound.said).toHaveLength(1);
	expect(sound.log.length).toBe(before + 1);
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
