import { MID_Y, PITCH_LENGTH, PITCH_WIDTH, STILL } from './ball.ts';
import type { PitchState, PlayerState, Side, Vec } from './pitch.ts';

const KICKER_GAP = 2;
// Where each player stands for a kick-off, as shares of the length and width
// from the side's own goal. The kicker's spot is set apart from this table.
const FORMATION = [
	{ along: 0.04, across: 0.5 },
	{ along: 0.2, across: 0.25 },
	{ along: 0.2, across: 0.75 },
	{ along: 0.35, across: 0.5 }
] as const;

function kickOffPlayers(side: Side, players: readonly PlayerState[]): PlayerState[] {
	const spots: Vec[] = [
		...FORMATION.map(({ along, across }) => ({
			x: side === 'home' ? PITCH_LENGTH * along : PITCH_LENGTH * (1 - along),
			y: PITCH_WIDTH * across
		})),
		{ x: PITCH_LENGTH / 2 + (side === 'home' ? -KICKER_GAP : KICKER_GAP), y: MID_Y }
	];
	const facing = { x: side === 'home' ? 1 : -1, y: 0 };
	return players.map((player, index) => ({ ...player, pos: spots[index] ?? player.pos, facing }));
}

/** Puts both sides at their kick-off places and the ball at the centre. */
export function atKickOff(state: PitchState, kickOff: Side): PitchState {
	const players = {
		home: kickOffPlayers('home', state.players.home),
		away: kickOffPlayers('away', state.players.away)
	};
	return {
		...state,
		players,
		kickOff,
		ball: {
			pos: { x: PITCH_LENGTH / 2, y: MID_Y },
			vel: STILL,
			carrier: null,
			kicker: null,
			kickedBy: null
		}
	};
}
