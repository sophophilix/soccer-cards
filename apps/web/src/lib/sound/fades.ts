/** How the music moves, in seconds, and how far a big sound dips it (ADR 0015 D3a). */
export const MUSIC_FADE_IN_S = 2;
export const MUSIC_FADE_OUT_S = 1.5;
export const MUSIC_LEVEL_CHANGE_S = 1;
export const DUCK_LEVEL = 0.4;
export const DUCK_DOWN_S = 0.15;
export const DUCK_UP_S = 0.8;
/** The sounds that dip the music. */
export const DUCKING_SOUNDS: readonly string[] = ['whistle', 'goal'];

/** The part of an audio parameter a ramp uses. */
export interface ParamLike {
	setValueAtTime(value: number, time: number): unknown;
	linearRampToValueAtTime(value: number, time: number): unknown;
	cancelScheduledValues?(time: number): unknown;
}

/** A parameter that ramps from wherever it is, so a new ramp never jumps. */
export interface Ramp {
	readonly target: number;
	readonly to: (target: number, seconds: number) => void;
}

/** Wraps a parameter that sits at `initial`. `now` reads the audio clock. */
export function createRamp(param: ParamLike, now: () => number, initial: number): Ramp {
	let from = initial;
	let target = initial;
	let start = 0;
	let end = 0;
	const valueAt = (t: number): number =>
		t >= end ? target : from + ((target - from) * (t - start)) / (end - start);
	param.setValueAtTime(initial, now());
	return {
		get target() {
			return target;
		},
		to(next, seconds) {
			const t = now();
			from = valueAt(t);
			param.cancelScheduledValues?.(t);
			param.setValueAtTime(from, t);
			param.linearRampToValueAtTime(next, t + seconds);
			target = next;
			start = t;
			end = t + seconds;
		}
	};
}
