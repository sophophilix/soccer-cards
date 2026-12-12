import { getSoundPlayer } from '../sound/player.ts';
import { prefersStill } from './motion.ts';

/** Vibration times in milliseconds: buzz, pause, buzz. Each is 200ms or less in all, and never repeats. */
export const BUZZ = {
	tear: [40],
	bigCard: [30, 40, 30, 40, 30],
	goal: [60, 40, 60],
	win: [40, 30, 40, 30, 40]
} as const satisfies Readonly<Record<string, readonly number[]>>;

/** A buzz's name in `BUZZ`. */
export type BuzzPattern = (typeof BUZZ)[keyof typeof BUZZ];

/** The part of the sound player a buzz follows. */
interface SoundSwitch {
	readonly sounds: boolean;
}

/**
 * Buzzes the phone where the browser can. Sounds off, reduced motion or no vibration API means
 * no buzz, and a browser that throws is ignored. `sound` defaults to the site's sound player.
 */
export function buzz(pattern: BuzzPattern, sound?: SoundSwitch): void {
	try {
		if (typeof navigator.vibrate !== 'function' || prefersStill()) return;
		if (!(sound ?? getSoundPlayer()).sounds) return;
		navigator.vibrate([...pattern]);
	} catch {
		// A buzz is a nicety. A browser that refuses it changes nothing for the player.
	}
}
