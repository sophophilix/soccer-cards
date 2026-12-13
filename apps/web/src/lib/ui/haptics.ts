import { getSoundPlayer } from '../sound/player.ts';
import { prefersStill } from './motion.ts';

/** Vibration times in milliseconds: buzz, pause, buzz. Each is 200ms or less in all, and never repeats. */
export const BUZZ = {
	tear: [40],
	bigCard: [30, 40, 30, 40, 30],
	goal: [60, 40, 60],
	win: [40, 30, 40, 30, 40]
} as const satisfies Readonly<Record<string, readonly number[]>>;

/** Buzzes the phone, unless Sounds is off, motion is reduced or the browser can't. */
export function buzz(
	pattern: (typeof BUZZ)[keyof typeof BUZZ],
	sound: { readonly sounds: boolean } = getSoundPlayer()
): void {
	try {
		if (typeof navigator.vibrate !== 'function' || prefersStill()) return;
		if (!sound.sounds) return;
		navigator.vibrate([...pattern]);
	} catch {
		// A buzz is a nicety: a browser that refuses it changes nothing.
	}
}
