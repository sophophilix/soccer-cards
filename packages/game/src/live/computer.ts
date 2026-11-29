import type { Division } from '../divisions.ts';
import type { Random } from '../random.ts';
import { REACTION_STEPS_BY_DIVISION, chooseInput } from './brain.ts';
import type { PitchState, Side, SideInput } from './pitch.ts';

/** What a computer side remembers between steps: its last choice and the steps left to hold it. */
export interface ComputerDriver {
	/** The choice being held, or null before the first step. */
	readonly held: SideInput | null;
	readonly stepsLeft: number;
}

/** A side that has not chosen yet. Use it at each kick-off, including after half time. */
export const NEW_COMPUTER_DRIVER: ComputerDriver = { held: null, stepsLeft: 0 };

/**
 * One step of a side the computer plays. It chooses on its first step, then holds
 * that choice for the division's reaction steps before it chooses again. A held
 * choice keeps its player and direction but never repeats a pass or shot.
 */
export function playComputer(
	driver: ComputerDriver,
	state: PitchState,
	side: Side,
	division: Division['id'],
	random: Random
): { readonly driver: ComputerDriver; readonly input: SideInput } {
	if (driver.held !== null && driver.stepsLeft > 0) {
		const { player, direction } = driver.held;
		return {
			driver: { held: driver.held, stepsLeft: driver.stepsLeft - 1 },
			input: { player, direction }
		};
	}
	const input = chooseInput(state, side, division, random);
	return {
		driver: { held: input, stepsLeft: REACTION_STEPS_BY_DIVISION[division] - 1 },
		input
	};
}
