/** A clip that has started: how long it lasts, and a way to stop it now. */
export interface Clip {
	readonly seconds: number;
	readonly stop: () => void;
}

export interface SpeechDeps {
	/** Starts the clip for a line, or returns nothing when there is none to play. */
	readonly start: (id: string) => Clip | undefined;
	/** Runs `fn` after `ms` and returns a way to cancel it. */
	readonly later: (fn: () => void, ms: number) => () => void;
	/** Tells the music to dip (true) or come back (false). Called only when it changes. */
	readonly onSpeaking: (speaking: boolean) => void;
}

/** What a screen asks for: a lead line, an optional second line and how it breaks in. */
export interface Speech {
	readonly say: (lead: string, second: string | undefined, cutIn: boolean) => void;
	readonly hush: () => void;
}

const MS_PER_SECOND = 1000;
const CLIP_FALLBACK_S = 2;

/** How long a decoded clip lasts, in seconds. */
export const clipSeconds = (buffer: object): number =>
	'duration' in buffer && typeof buffer.duration === 'number' ? buffer.duration : CLIP_FALLBACK_S;

/**
 * Plays commentary lines one at a time. One call can wait behind the clip that is playing, and a
 * newer call replaces it. A cut in stops what is said and starts at once.
 */
export function createSpeech({ start, later, onSpeaking }: SpeechDeps): Speech {
	let current: { stop: () => void; cancel: () => void } | undefined;
	let nextSecond: string | undefined;
	let waiting: { lead: string; second: string | undefined } | undefined;
	let speaking = false;

	const setSpeaking = (on: boolean): void => {
		if (speaking === on) return;
		speaking = on;
		onSpeaking(on);
	};
	const stopCurrent = (): void => {
		current?.cancel();
		current?.stop();
		current = undefined;
	};
	/** Starts the next line that can play: the pending second line, else the waiting call. */
	const advance = (): void => {
		for (;;) {
			let id = nextSecond;
			nextSecond = undefined;
			if (id === undefined && waiting !== undefined) {
				id = waiting.lead;
				nextSecond = waiting.second;
				waiting = undefined;
			}
			if (id === undefined) {
				setSpeaking(false);
				return;
			}
			const clip = start(id);
			if (clip === undefined) continue;
			current = {
				stop: clip.stop,
				cancel: later(() => {
					current = undefined;
					advance();
				}, clip.seconds * MS_PER_SECOND)
			};
			setSpeaking(true);
			return;
		}
	};

	return {
		say(lead, second, cutIn) {
			if (cutIn) stopCurrent();
			nextSecond = undefined;
			waiting = { lead, second };
			if (current === undefined) advance();
		},
		hush() {
			stopCurrent();
			nextSecond = undefined;
			waiting = undefined;
			setSpeaking(false);
		}
	};
}
