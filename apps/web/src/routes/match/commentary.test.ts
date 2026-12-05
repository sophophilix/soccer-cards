import { toCardId } from '@soccer-cards/game';
import type { CardId, Kick, Moment, ShootOut } from '@soccer-cards/game';
import { describe, expect, it } from 'vitest';
import { createRandom } from '@soccer-cards/game';
import type { Memory } from '../../lib/commentary/choose.ts';
import { aLead, aSecond } from '../../lib/commentary/commentary-fixtures.ts';
import {
	commentaryScript,
	edgeBanner,
	kickLine,
	momentLine,
	shootOutScript,
	speakerLabel
} from './commentary.ts';

const nameOf = (id: CardId): string => id.toUpperCase();
const aMoment = (changes: Partial<Moment>): Moment => ({
	minute: 7,
	side: 'home',
	ballWinner: toCardId('mid'),
	shooter: toCardId('fwd'),
	keeper: toCardId('gk'),
	outcome: 'goal',
	...changes
});

describe('momentLine', () => {
	it('tells of a goal for the player', () => {
		expect(momentLine(aMoment({}), nameOf)).toEqual({
			text: "7' MID wins the ball for you. FWD shoots… GOAL for you!",
			isGoal: true
		});
	});

	it('tells of a goal for the AI', () => {
		const line = momentLine(aMoment({ side: 'away' }), nameOf);

		expect(line.text).toBe("7' MID wins the ball for the AI. FWD shoots… GOAL for the AI!");
		expect(line.isGoal).toBe(true);
	});

	it('names the keeper who made a save', () => {
		const line = momentLine(aMoment({ outcome: 'save' }), nameOf);

		expect(line).toEqual({
			text: "7' MID wins the ball for you. FWD shoots… saved by GK.",
			isGoal: false
		});
	});

	it('says a shot went just wide', () => {
		const line = momentLine(aMoment({ outcome: 'wide', side: 'away' }), nameOf);

		expect(line.text).toBe("7' MID wins the ball for the AI. FWD shoots… just wide.");
		expect(line.isGoal).toBe(false);
	});
});

describe('kickLine', () => {
	const aKick = (changes: Partial<Kick>): Kick => ({
		kicker: 'player',
		shot: 'left',
		dive: 'right',
		outcome: 'goal',
		...changes
	});

	it('tells of the player scoring', () => {
		expect(kickLine(aKick({}))).toEqual({
			text: 'You shoot left, the keeper goes right: GOAL!',
			isGoal: true
		});
	});

	it('tells of a save', () => {
		const line = kickLine(aKick({ shot: 'middle', dive: 'middle', outcome: 'save' }));

		expect(line).toEqual({
			text: 'You shoot the middle, the keeper goes the middle: SAVED!',
			isGoal: false
		});
	});

	it('tells of a kick over the bar', () => {
		expect(kickLine(aKick({ outcome: 'miss' })).text).toBe(
			'You shoot left, the keeper goes right: over the bar!'
		);
	});

	it('tells of the other side kicking at the player keeper', () => {
		const line = kickLine(aKick({ kicker: 'opponent', shot: 'right', dive: 'middle' }));

		expect(line.text).toBe('They shoot right, your keeper goes the middle: GOAL!');
	});
});

describe('edgeBanner', () => {
	it('praises the player who read the AI', () => {
		expect(edgeBanner('home', 'attack', 'defend')).toBe(
			'Good read! All-out attack beats Park the bus. Your whole team plays better.'
		);
	});

	it('says the AI out-thought the player', () => {
		expect(edgeBanner('away', 'attack', 'counter')).toBe(
			'The AI out-thought you. Counter-attack beats All-out attack. Its whole team plays better.'
		);
	});

	it('says nothing when neither side has the edge', () => {
		expect(edgeBanner('none', 'attack', 'attack')).toBeUndefined();
	});
});

describe('speakerLabel', () => {
	it.each([
		['lead', 'Commentator:'],
		['second', 'Second commentator:']
	])('names the %s speaker', (speaker, label) => {
		expect(speakerLabel(speaker)).toBe(label);
	});
});

describe('commentaryScript', () => {
	const said = (id: string, speaker: 'lead' | 'second', event: string) => ({
		...(speaker === 'lead' ? aLead(id, event, 'calm') : aSecond(id, event, 'any')),
		text: `${id} text`
	});
	const list = {
		lines: [
			said('k', 'lead', 'kickoff'),
			said('h', 'lead', 'halftime'),
			said('g', 'lead', 'goal'),
			said('s', 'lead', 'save'),
			said('f', 'lead', 'fulltime'),
			said('f2', 'second', 'fulltime')
		]
	};
	const moments = [
		aMoment({ minute: 10 }),
		aMoment({ minute: 40, outcome: 'save' }),
		aMoment({ minute: 50, outcome: 'wide' })
	];

	it('puts the half time lines before the first moment after minute 45 only', () => {
		const ids = (all: typeof moments): string[][] =>
			commentaryScript(list, all, createRandom(1)).moments.map((each) =>
				each.halftime.map((line) => line.id)
			);

		expect(ids(moments)).toEqual([[], [], ['h']]);
		expect(ids(moments.slice(0, 2))).toEqual([[], []]);
	});

	it('gives each line its speaker label and text', () => {
		const script = commentaryScript(list, [], createRandom(1));

		expect(script.kickoff).toEqual([{ id: 'k', label: 'Commentator:', text: 'k text' }]);
		expect(script.fulltime.map((line) => line.label)).toEqual([
			'Commentator:',
			'Second commentator:'
		]);
	});

	it('chooses lines for each moment outcome', () => {
		const script = commentaryScript(list, moments, createRandom(1));

		expect(script.moments.map((each) => each.lines.map((line) => line.id))).toEqual([
			['g'],
			['s'],
			[]
		]);
	});

	it('gives the same lines for the same seed', () => {
		const again = (): unknown => commentaryScript(list, moments, createRandom(7));

		expect(again()).toEqual(again());
	});
});

describe('shootOutScript', () => {
	const said = (id: string, speaker: 'lead' | 'second', event: string) => ({
		...(speaker === 'lead' ? aLead(id, event, 'calm') : aSecond(id, event, 'any')),
		text: `${id} text`
	});
	const list = {
		lines: [
			said('g', 'lead', 'pk-goal'),
			said('s', 'lead', 'pk-save'),
			said('m', 'lead', 'pk-miss'),
			said('g2', 'lead', 'pk-goal')
		]
	};
	const aKick = (outcome: Kick['outcome'], kicker: Kick['kicker'] = 'player'): Kick => ({
		kicker,
		shot: 'left',
		dive: 'right',
		outcome
	});
	const aShootOut = (kicks: readonly Kick[], isOver = false): ShootOut => ({
		goalkeepers: { player: 80, opponent: 80 },
		kicks,
		score: { player: 0, opponent: 0 },
		status: isOver ? { kind: 'over', winner: 'player' } : { kind: 'kicking', next: 'opponent' }
	});
	const start: Memory = { said: [], misses: { child: 0, ai: 0 } };
	const ids = (kicks: readonly Kick[], isOver = false, memory = start): string[][] =>
		shootOutScript(list, aShootOut(kicks, isOver), memory, createRandom(1)).map((each) =>
			each.lines.map((line) => line.id)
		);

	it('chooses the event for each kick outcome', () => {
		const chosen = ids([aKick('save'), aKick('miss', 'opponent')]);

		expect(chosen).toEqual([['s'], ['m']]);
	});

	it('gives a goal either of its lines', () => {
		expect(['g', 'g2']).toContain(ids([aKick('goal')])[0]?.[0]);
	});

	it('marks only the last kick of a shoot-out that is over as deciding', () => {
		const kicks = [aKick('goal'), aKick('save', 'opponent'), aKick('goal')];
		const flags = (isOver: boolean): boolean[] =>
			shootOutScript(list, aShootOut(kicks, isOver), start, createRandom(1)).map(
				(each) => each.deciding
			);

		expect(flags(true)).toEqual([false, false, true]);
		expect(flags(false)).toEqual([false, false, false]);
	});

	it('gives the same lines for the same seed', () => {
		const kicks = [aKick('goal'), aKick('goal', 'opponent'), aKick('goal')];

		expect(ids(kicks)).toEqual(ids(kicks));
	});

	it('keeps a kick lines when a later kick is taken', () => {
		const kicks = [aKick('goal'), aKick('goal', 'opponent'), aKick('goal')];

		expect(ids(kicks).slice(0, 2)).toEqual(ids(kicks.slice(0, 2)));
	});

	it('starts from the memory of the match, so it avoids what the match said', () => {
		const memory: Memory = { said: ['g'], misses: { child: 0, ai: 0 } };

		expect(ids([aKick('goal')], false, memory)).toEqual([['g2']]);
	});

	it('hands on the match memory in its script', () => {
		const match = commentaryScript(
			{ lines: [said('k', 'lead', 'kickoff'), said('f', 'lead', 'fulltime')] },
			[],
			createRandom(1)
		);

		expect(match.memory.said).toEqual(['k', 'f']);
	});
});
