import type {
	CardId,
	Corner,
	Kick,
	Moment,
	Random,
	ShootOut,
	SideName,
	Tactic
} from '@soccer-cards/game';
import { chooseLines } from '../../lib/commentary/choose.ts';
import type { Call, CommentaryLine as ListedLine, Memory } from '../../lib/commentary/choose.ts';
import { TACTIC_WORDS } from './match-words.ts';

/** One line of commentary, and whether it tells of a goal. */
interface CommentaryLine {
	readonly text: string;
	readonly isGoal: boolean;
}

const WHO: Record<SideName, string> = { home: 'you', away: 'the AI' };

/** The line for one moment: who won the ball, who shot and how it ended. */
export function momentLine(moment: Moment, nameOf: (id: CardId) => string): CommentaryLine {
	const who = WHO[moment.side];
	const start = `${String(moment.minute)}' ${nameOf(moment.ballWinner)} wins the ball for ${who}. ${nameOf(moment.shooter)} shoots… `;
	switch (moment.outcome) {
		case 'goal':
			return { text: `${start}GOAL for ${who}!`, isGoal: true };
		case 'save':
			return { text: `${start}saved by ${nameOf(moment.keeper)}.`, isGoal: false };
		case 'wide':
			return { text: `${start}just wide.`, isGoal: false };
		default:
			return moment.outcome satisfies never;
	}
}

const CORNER_WORDS: Record<Corner, string> = { left: 'left', middle: 'the middle', right: 'right' };

/** The line for one penalty kick: where it went, where the keeper dived and how it ended. */
export function kickLine(kick: Kick): CommentaryLine {
	const shot = CORNER_WORDS[kick.shot];
	const dive = CORNER_WORDS[kick.dive];
	const start =
		kick.kicker === 'player'
			? `You shoot ${shot}, the keeper goes ${dive}: `
			: `They shoot ${shot}, your keeper goes ${dive}: `;
	switch (kick.outcome) {
		case 'goal':
			return { text: `${start}GOAL!`, isGoal: true };
		case 'save':
			return { text: `${start}SAVED!`, isGoal: false };
		case 'miss':
			return { text: `${start}over the bar!`, isGoal: false };
		default:
			return kick.outcome satisfies never;
	}
}

/** What the banner says when a side has the tactical edge, or nothing when neither has. */
export function edgeBanner(
	edge: SideName | 'none',
	home: Tactic,
	away: Tactic
): string | undefined {
	const name = (tactic: Tactic): string => TACTIC_WORDS[tactic].name;
	if (edge === 'home') {
		return `Good read! ${name(home)} beats ${name(away)}. Your whole team plays better.`;
	}
	if (edge === 'away') {
		return `The AI out-thought you. ${name(away)} beats ${name(home)}. Its whole team plays better.`;
	}
	return undefined;
}

/** A listed commentary line with the words it says. */
interface SpokenListedLine extends ListedLine {
	readonly text: string;
}

/** The commentary list as the match reads it: every line carries its words. */
export interface SpokenList {
	readonly lines: readonly SpokenListedLine[];
}

/** One line a commentator says, with who says it, for the sound and for the text. */
export interface SaidLine {
	readonly id: string;
	readonly label: string;
	readonly text: string;
}

/** What is said at one moment: any half time lines first, then the lines for its outcome. */
interface MomentSpeech {
	readonly halftime: readonly SaidLine[];
	readonly lines: readonly SaidLine[];
}

/** Every line a match says, chosen before kick-off so a seed gives the same match. */
export interface CommentaryScript {
	readonly kickoff: readonly SaidLine[];
	readonly moments: readonly MomentSpeech[];
	readonly fulltime: readonly SaidLine[];
	/** What the match has said, for the shoot-out to start from. */
	readonly memory: Memory;
}

/** The label before a spoken line in the text, so a reader knows who said it. */
export function speakerLabel(speaker: string): string {
	return speaker === 'second' ? 'Second commentator:' : 'Commentator:';
}

const HALF_TIME_MINUTE = 45;
const FULL_TIME_MINUTE = 90;
const NO_SCORE = { child: 0, ai: 0 };

/** Chooses the lines for kick-off, each moment, half time and full time, in match order. */
export function commentaryScript(
	list: SpokenList,
	moments: readonly Moment[],
	random: Random
): CommentaryScript {
	let memory: Memory = { said: [], misses: NO_SCORE };
	let score = NO_SCORE;
	const speak = (call: Call): readonly SaidLine[] => {
		const spoken = sayCall(list, call, memory, random);
		memory = spoken.memory;
		return spoken.lines;
	};
	const still = (event: string, minute: number): Call => ({
		event,
		minute,
		before: score,
		after: score,
		side: 'child',
		deciding: false
	});

	const kickoff = speak(still('kickoff', 0));
	let hasHalfTime = false;
	const speeches = moments.map((moment): MomentSpeech => {
		const isHalfTime = !hasHalfTime && moment.minute > HALF_TIME_MINUTE;
		hasHalfTime ||= isHalfTime;
		const halftime = isHalfTime ? speak(still('halftime', HALF_TIME_MINUTE)) : [];
		const side = moment.side === 'home' ? 'child' : 'ai';
		const before = score;
		if (moment.outcome === 'goal') {
			score = { ...score, [side]: score[side] + 1 };
		}
		const lines = speak({
			event: moment.outcome,
			minute: moment.minute,
			before,
			after: score,
			side,
			deciding: false
		});
		return { halftime, lines };
	});
	const last = moments.at(-1)?.minute ?? 0;
	return {
		kickoff,
		moments: speeches,
		fulltime: speak(still('fulltime', Math.max(FULL_TIME_MINUTE, last))),
		memory
	};
}

/** The lines for one call, with the words and speaker of each, and the memory after them. */
function sayCall(
	list: SpokenList,
	call: Call,
	memory: Memory,
	random: Random
): { readonly lines: readonly SaidLine[]; readonly memory: Memory } {
	const chosen = chooseLines(list, call, memory, random);
	const lines = [chosen.lead, chosen.second].flatMap((line) => {
		const listed = list.lines.find((each) => each.id === line?.id);
		return listed === undefined
			? []
			: [{ id: listed.id, label: speakerLabel(listed.speaker), text: listed.text }];
	});
	return { lines, memory: chosen.memory };
}

/** What is said at one penalty kick, and whether it ended the shoot-out. */
export interface KickSpeech {
	readonly lines: readonly SaidLine[];
	readonly deciding: boolean;
}

const KICK_EVENTS: Record<Kick['outcome'], string> = {
	goal: 'pk-goal',
	save: 'pk-save',
	miss: 'pk-miss'
};

/** Chooses the lines for every kick so far, in order, from the match's memory. */
export function shootOutScript(
	list: SpokenList,
	shootOut: Pick<ShootOut, 'kicks' | 'status'>,
	start: Memory,
	random: Random
): readonly KickSpeech[] {
	let memory = start;
	let score = NO_SCORE;
	const isOver = shootOut.status.kind === 'over';
	return shootOut.kicks.map((kick, index): KickSpeech => {
		const side = kick.kicker === 'player' ? 'child' : 'ai';
		const before = score;
		if (kick.outcome === 'goal') score = { ...score, [side]: score[side] + 1 };
		const deciding = isOver && index === shootOut.kicks.length - 1;
		const spoken = sayCall(
			list,
			{
				event: KICK_EVENTS[kick.outcome],
				minute: FULL_TIME_MINUTE,
				before,
				after: score,
				side,
				deciding
			},
			memory,
			random
		);
		memory = spoken.memory;
		return { lines: spoken.lines, deciding };
	});
}
