import type { Component } from 'svelte';
import DribblingSession from './DribblingSession.svelte';
import GoalkeepingSession from './GoalkeepingSession.svelte';
import JugglingSession from './JugglingSession.svelte';
import ShootingSession from './ShootingSession.svelte';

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
export const SESSION_ENTRIES: readonly SessionEntry[] = [
	{
		id: 'juggling',
		name: 'Juggling',
		blurb: 'Tap as the ball falls. Ten keeps make a round.',
		component: JugglingSession
	},
	{
		id: 'shooting',
		name: 'Shooting',
		blurb: 'Swipe to shoot. Five shots make a round.',
		component: ShootingSession
	},
	{
		id: 'keep',
		name: 'Goalkeeping',
		blurb: 'Swipe to dive at the shot. Eight shots make a round.',
		component: GoalkeepingSession
	},
	{
		id: 'dribbling',
		name: 'Dribbling',
		blurb: 'Hold to run and slide to steer. Ten cones make a round.',
		component: DribblingSession
	}
];
