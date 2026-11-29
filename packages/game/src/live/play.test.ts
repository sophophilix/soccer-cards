import { describe, expect, it } from 'vitest';
import { toCardId } from '../cards.ts';
import type { Card } from '../cards.ts';
import type { Random } from '../random.ts';
import { aCard } from '../testing/cards.ts';
import { switchPlayer } from './brain.ts';
import { NEW_COMPUTER_DRIVER } from './computer.ts';
import { HALF_SECONDS, pause } from './match.ts';
import { playStep, startLiveGame } from './play.ts';
import type { LiveGame } from './play.ts';
import type { PitchState, PlayerState, Side } from './pitch.ts';

const always: Random = { nextInt: (min) => min, sample: (items) => [...items], chance: () => true };
const never: Random = { nextInt: (min) => min, sample: (items) => [...items], chance: () => false };

const aSide = (prefix: string, defence = 60): Card[] => [
	aCard({ id: toCardId(`${prefix}-gk`), position: 'GK' }),
	...[1, 2, 3, 4].map((n) => aCard({ id: toCardId(`${prefix}-${String(n)}`), defence }))
];

const aGame = (defence = 60): LiveGame => {
	const result = startLiveGame(aSide('h'), aSide('a', defence), 'division-4', { 'h-1': 'Kerr' });
	if (!result.ok) throw new Error(result.reason);
	return result.value;
};

const placed = (game: LiveGame, side: Side, spots: readonly (readonly [number, number])[]) =>
	game.match.pitch.players[side].map((player, index): PlayerState => ({
		...player,
		pos: { x: spots[index]?.[0] ?? 0, y: spots[index]?.[1] ?? 0 }
	}));

const withPitch = (game: LiveGame, pitch: PitchState, controlled = game.controlled): LiveGame => ({
	...game,
	controlled,
	match: { ...game.match, pitch }
});

const idle = { direction: { x: 0, y: 0 } };

describe('playStep', () => {
	it('moves the computer side as well as the child', () => {
		const game = aGame();
		const { game: after } = playStep(game, { direction: { x: 1, y: 0 } }, never);
		expect(after.match.steps).toBe(1);
		expect(after.match.pitch.players.home[game.controlled]?.pos).not.toEqual(
			game.match.pitch.players.home[game.controlled]?.pos
		);
		expect(after.match.pitch.players.away[4]?.pos).not.toEqual(
			game.match.pitch.players.away[4]?.pos
		);
	});

	it('moves the child to their player nearest the ball when the away side wins it', () => {
		const game = aGame(99);
		const pitch: PitchState = {
			...game.match.pitch,
			players: {
				home: placed(game, 'home', [
					[5, 30],
					[50, 30],
					[40, 10],
					[40, 50],
					[10, 30]
				]),
				away: placed(game, 'away', [
					[95, 30],
					[52, 30],
					[90, 5],
					[90, 55],
					[95, 5]
				])
			},
			ball: {
				...game.match.pitch.ball,
				pos: { x: 50, y: 30 },
				carrier: { side: 'home', index: 1 }
			}
		};
		const { game: after } = playStep(withPitch(game, pitch, 4), idle, always);
		expect(after.match.pitch.ball.carrier?.side).toBe('away');
		expect(after.controlled).toBe(switchPlayer(after.match.pitch, 'home'));
		expect(after.controlled).not.toBe(4);
	});

	it('moves control to the next nearest player on a Switch input', () => {
		const game = aGame();
		const pitch: PitchState = {
			...game.match.pitch,
			players: {
				home: placed(game, 'home', [
					[5, 30],
					[10, 30],
					[52, 30],
					[60, 30],
					[70, 30]
				]),
				away: placed(game, 'away', [
					[95, 30],
					[95, 5],
					[95, 55],
					[90, 5],
					[90, 55]
				])
			},
			ball: { ...game.match.pitch.ball, pos: { x: 50, y: 30 }, carrier: null }
		};
		const { game: after } = playStep(
			withPitch(game, pitch, 2),
			{ direction: { x: 0, y: 1 }, action: 'switch' },
			never
		);
		expect(after.controlled).toBe(3);
		expect(after.match.pitch.players.home[3]?.pos.y).toBeGreaterThan(30);
		expect(after.match.pitch.players.home[2]?.pos.y).toBe(30);
	});

	it('goes round to the nearest player after the farthest', () => {
		const game = aGame();
		const pitch: PitchState = {
			...game.match.pitch,
			players: {
				home: placed(game, 'home', [
					[5, 30],
					[10, 30],
					[52, 30],
					[60, 30],
					[70, 30]
				]),
				away: placed(game, 'away', [
					[95, 30],
					[95, 5],
					[95, 55],
					[90, 5],
					[90, 55]
				])
			},
			ball: { ...game.match.pitch.ball, pos: { x: 50, y: 30 }, carrier: null }
		};
		const { game: after } = playStep(
			withPitch(game, pitch, 1),
			{ ...idle, action: 'switch' },
			never
		);
		expect(after.controlled).toBe(2);
	});

	it('starts the computer driver fresh after half time', () => {
		let game = aGame();
		let before = game;
		while (game.match.half === 1) {
			before = game;
			game = playStep(game, idle, never).game;
		}
		expect(game.match.seconds).toBe(HALF_SECONDS);
		expect(before.driver).not.toEqual(NEW_COMPUTER_DRIVER);
		expect(game.driver).toEqual(NEW_COMPUTER_DRIVER);
	});

	it('starts the computer driver fresh at the kick-off after a goal', () => {
		const game = aGame();
		const pitch: PitchState = {
			...game.match.pitch,
			players: {
				home: placed(game, 'home', [
					[5, 30],
					[10, 30],
					[20, 30],
					[30, 30],
					[40, 5]
				]),
				away: placed(game, 'away', [
					[95, 30],
					[90, 5],
					[90, 55],
					[80, 5],
					[80, 55]
				])
			},
			ball: {
				pos: { x: 99, y: 30 },
				vel: { x: 400, y: 0 },
				carrier: null,
				kicker: null,
				kickedBy: null
			}
		};
		const warm = { ...withPitch(game, pitch), driver: { held: null, stepsLeft: 5 } };
		const { game: after, events } = playStep(warm, idle, never);
		expect(after.match.pitch.score.home).toBe(1);
		expect(after.driver).toEqual(NEW_COMPUTER_DRIVER);
		expect(events.map((event) => event.kind)).toEqual(['goal', 'kick-off']);
	});

	it('returns the same game and no events while paused', () => {
		const paused: LiveGame = { ...aGame(), match: pause(aGame().match) };
		const result = playStep(paused, { direction: { x: 1, y: 0 }, action: 'shoot' }, never);
		expect(result.game).toBe(paused);
		expect(result.events).toEqual([]);
	});

	it('gives the first step the kick-off', () => {
		expect(playStep(aGame(), idle, never).events).toEqual([{ kind: 'kick-off', step: 1 }]);
	});
});

describe('startLiveGame', () => {
	it('refuses a side without five players', () => {
		expect(startLiveGame(aSide('h').slice(1), aSide('a'), 'division-4', {})).toEqual({
			ok: false,
			reason: 'needs-five-players',
			side: 'home'
		});
	});
});
