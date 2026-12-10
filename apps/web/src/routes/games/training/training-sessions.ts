import type { Component } from 'svelte';

/** What the training ground gives a session. */
export interface SessionProps {
	/** Called once, when the round ends, with its points: a whole number from 0 to 10. */
	readonly onFinish: (points: number) => void;
}

/** One session the child can play: its id is one of the game's `TRAINING_SESSIONS`. */
export interface SessionEntry {
	readonly id: string;
	readonly name: string;
	readonly blurb: string;
	readonly component: Component<SessionProps>;
}

/** The sessions on offer. T-0299 to T-0302 add one each. */
export const SESSION_ENTRIES: readonly SessionEntry[] = [];
