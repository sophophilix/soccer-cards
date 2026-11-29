import { STATE_KEY } from '../state/player-store.ts';
import type { ItemStorage } from '../state/player-store.ts';

/** Where the speed is kept. "Start again" removes it with the saved game. */
export const SPEED_KEY = `${STATE_KEY}:speed`;
/** How fast a Slow match runs, against Normal at 1 (ADR 0014 D8). */
export const SLOW_SCALE = 0.6;

export type SpeedSetting = 'slow' | 'normal';

/** The match speed a child chose, kept on the device. */
export interface Speed {
	readonly value: SpeedSetting;
	/** The share of full speed to play at. */
	readonly scale: number;
	/** Reads the saved choice, once. Anything missing or unreadable is Slow. */
	readonly load: () => void;
	readonly set: (value: SpeedSetting) => void;
}

/** Creates the setting. Storage is first asked for on `load`, never while prerendering. */
export function createSpeed(getStorage: () => ItemStorage | undefined): Speed {
	let value = $state<SpeedSetting>('slow');
	let loaded = false;

	const load = (): void => {
		if (loaded) return;
		loaded = true;
		try {
			if (getStorage()?.getItem(SPEED_KEY) === 'normal') value = 'normal';
		} catch {
			// Private or blocked storage: Slow stands.
		}
	};

	return {
		get value() {
			return value;
		},
		get scale() {
			return value === 'slow' ? SLOW_SCALE : 1;
		},
		load,
		set(next) {
			load();
			value = next;
			try {
				getStorage()?.setItem(SPEED_KEY, next);
			} catch {
				// Storage that throws still lets the speed work for this visit.
			}
		}
	};
}
