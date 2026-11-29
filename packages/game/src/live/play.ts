import type { Card } from '../cards.ts';
import type { Division } from '../divisions.ts';
import type { Random } from '../random.ts';
import { switchPlayer } from './brain.ts';
import { NEW_COMPUTER_DRIVER, playComputer } from './computer.ts';
import type { ComputerDriver } from './computer.ts';
import { NO_EVENT_MEMORY, describeStep } from './events.ts';
import type { EventMemory, LiveEvent, SurnameBook } from './events.ts';
import type { KickAction } from './kick.ts';
import { createLiveMatch, tickMatch } from './match.ts';
import type { LiveMatch } from './match.ts';
import type { PitchInputs, PitchRefusal, Side, SideInput, Vec } from './pitch.ts';

/** What the child does in one step: a way to move, and a kick or a switch of player. */
export interface ChildInput {
	readonly direction: Vec;
	readonly action?: KickAction | 'switch';
}

/** A live match with the computer side, the child's player and what the events remember. */
export interface LiveGame {
	readonly match: LiveMatch;
	readonly division: Division['id'];
	readonly driver: ComputerDriver;
	/** The home player the child moves. */
	readonly controlled: number;
	readonly names: SurnameBook;
	readonly memory: EventMemory;
}

export type LiveGameResult =
	| { readonly ok: true; readonly value: LiveGame }
	| { readonly ok: false; readonly reason: PitchRefusal; readonly side: Side };

/** Sets up a live game. The child plays home, and starts with the player nearest the ball. */
export function startLiveGame(
	home: readonly Card[],
	away: readonly Card[],
	division: Division['id'],
	names: SurnameBook
): LiveGameResult {
	const created = createLiveMatch(home, away);
	if (!created.ok) return created;
	return {
		ok: true,
		value: {
			match: created.value,
			division,
			driver: NEW_COMPUTER_DRIVER,
			controlled: switchPlayer(created.value.pitch, 'home'),
			names,
			memory: NO_EVENT_MEMORY
		}
	};
}

/** The outfield player after `current`, with the home side ordered nearest the ball first. */
function nextNearest(match: LiveMatch, current: number): number {
	const ball = match.pitch.ball.pos;
	const order = match.pitch.players.home
		.map((player, index) => ({
			index,
			gap: Math.hypot(player.pos.x - ball.x, player.pos.y - ball.y)
		}))
		.filter(({ index }) => index > 0)
		.sort((a, b) => a.gap - b.gap || a.index - b.index);
	const at = order.findIndex(({ index }) => index === current);
	return order[(at + 1) % order.length]?.index ?? current;
}

function homeInput(controlled: number, child: ChildInput): SideInput {
	const { action } = child;
	return action === undefined || action === 'switch'
		? { player: controlled, direction: child.direction }
		: { player: controlled, direction: child.direction, action };
}

export interface LiveStep {
	readonly game: LiveGame;
	readonly events: readonly LiveEvent[];
}

/**
 * Plays one step: the child's input for home, the computer for away, and a switch of
 * the child's player when the away side takes the ball. A paused or finished game is
 * returned as it is, with no events.
 */
export function playStep(game: LiveGame, child: ChildInput, random: Random): LiveStep {
	const { match } = game;
	if (match.phase !== 'playing') return { game, events: [] };
	const controlled =
		child.action === 'switch' ? nextNearest(match, game.controlled) : game.controlled;
	const computer = playComputer(game.driver, match.pitch, 'away', game.division, random);
	const inputs: PitchInputs = { home: homeInput(controlled, child), away: computer.input };
	const after = tickMatch(match, inputs, random);
	const { events, memory } = describeStep({
		before: match,
		after,
		inputs,
		names: game.names,
		memory: game.memory
	});
	const restarted =
		after.half !== match.half ||
		after.pitch.score.home !== match.pitch.score.home ||
		after.pitch.score.away !== match.pitch.score.away;
	const lost =
		after.pitch.ball.carrier?.side === 'away' && match.pitch.ball.carrier?.side !== 'away';
	return {
		game: {
			...game,
			match: after,
			driver: restarted ? NEW_COMPUTER_DRIVER : computer.driver,
			controlled: lost ? switchPlayer(after.pitch, 'home') : controlled,
			memory
		},
		events
	};
}
