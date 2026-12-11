/** The field is 300 by 220 units. The goal is `goalLeft` to `goalRight`, the ball sits at `ballX`, `ballY`. */
export const SHOOT = {
	shots: 5,
	goalLeft: 80,
	goalRight: 220,
	goalY: 60,
	ballX: 150,
	ballY: 180,
	keeperY: 58,
	keeperHalf: 17,
	minPower: 0.25,
	aimReach: 85
} as const;

const BALL_GRAB_UNITS = 30;
const TAP_PX = 14;
const SWIPE_PX_PER_MS_AT_FULL = 1.4;
const MIN_SWIPE_MS = 16;
const MAX_SWIPE_ANGLE = 1.2;
const AIM_PER_RADIAN = 1 / 0.6;
const AIM_STEP_LIMIT = 1;
const SLOW_FACTOR = 2.2;
const CHARGE_SECONDS = 1.2;
const SWAY_FROM = 130;
const SWAY_TO = 170;
const SWAY_SPEED = 30;
const SWAY_SPEED_SLOW = 14;
const KEEPER_SPEED = 80;
const KEEPER_SPEED_SLOW = 40;
const KEEPER_REACT_SECONDS = 0.25;
const KEEPER_EDGE = 10;
const GOAL_SLACK = 2;
const FLIGHT_BASE_SECONDS = 1.1;
const FLIGHT_POWER_SECONDS = 0.7;
const READ_BASE = 0.8;
const READ_POWER = 0.45;
const SOFT_POWER = 0.4;
const PAUSE_SECONDS = 1;
const PAUSE_SECONDS_SLOW = 1.6;
const MAX_STEP_SECONDS = 0.05;

/** `ready` the child lines up, `fly` the ball is on its way, `wait` the pause after a shot, `over` the round is done. */
type ShootPhase = 'ready' | 'fly' | 'wait' | 'over';

/** A shot in the air: where it ends, how long it flies, and how long it has flown. */
interface Flight {
	readonly targetX: number;
	readonly seconds: number;
	readonly t: number;
	readonly isWide: boolean;
	readonly isSoft: boolean;
}

/** One round of shooting at one moment. `aim` is -1 to 1 across the goal, `power` 0 to 1. */
export interface Shoot {
	readonly phase: ShootPhase;
	readonly shots: number;
	readonly goals: number;
	readonly aim: number;
	readonly power: number;
	readonly isCharging: boolean;
	readonly keeperX: number;
	readonly keeperDir: 1 | -1;
	readonly wantX: number;
	readonly flight: Flight | undefined;
	readonly rest: number;
	readonly say: string;
}

/** A new round: the keeper sways while the child lines up. */
export function startShoot(): Shoot {
	return {
		phase: 'ready',
		shots: 0,
		goals: 0,
		aim: 0,
		power: 0,
		isCharging: false,
		keeperX: SHOOT.ballX,
		keeperDir: 1,
		wantX: SHOOT.ballX,
		flight: undefined,
		rest: 0,
		say: 'Shooting. Shot 1 of 5. Swipe from the ball towards the goal.'
	};
}

/** True when a touch at this point of the field is on the ball. */
export function isOnBall(x: number, y: number): boolean {
	return Math.hypot(x - SHOOT.ballX, y - SHOOT.ballY) <= BALL_GRAB_UNITS;
}

/** The aim and power of a swipe of `dxPx` by `dyPx` over `ms`. A tap is soft and straight, and so is a swipe away from the goal. */
export function swipeShot(
	dxPx: number,
	dyPx: number,
	ms: number
): { readonly aim: number; readonly power: number } {
	const dist = Math.hypot(dxPx, dyPx);
	if (dist < TAP_PX || dyPx >= 0) return { aim: 0, power: SHOOT.minPower };
	const speed = dist / Math.max(MIN_SWIPE_MS, ms) / SWIPE_PX_PER_MS_AT_FULL;
	const power = Math.min(1, Math.max(SHOOT.minPower, speed));
	const angle = Math.max(-MAX_SWIPE_ANGLE, Math.min(MAX_SWIPE_ANGLE, Math.atan2(dxPx, -dyPx)));
	return { aim: angle * AIM_PER_RADIAN, power };
}

/**
 * Shoots. `roll` is a number from 0 to 1 that decides whether the keeper reads the shot.
 * A soft shot is read more often than a hard one, and a keeper who misreads it goes the other way.
 */
export function takeShot(
	shoot: Shoot,
	{ aim, power, roll, isSlow }: { aim: number; power: number; roll: number; isSlow: boolean }
): Shoot {
	if (shoot.phase !== 'ready') return shoot;
	const factor = isSlow ? SLOW_FACTOR : 1;
	const targetX = SHOOT.ballX + aim * SHOOT.aimReach;
	const reads = roll < READ_BASE - READ_POWER * power;
	return {
		...shoot,
		phase: 'fly',
		power: 0,
		isCharging: false,
		wantX: reads ? targetX : 2 * SHOOT.ballX - targetX,
		flight: {
			targetX,
			seconds: (FLIGHT_BASE_SECONDS - FLIGHT_POWER_SECONDS * power) * factor,
			t: 0,
			isWide: targetX < SHOOT.goalLeft - GOAL_SLACK || targetX > SHOOT.goalRight + GOAL_SLACK,
			isSoft: power < SOFT_POWER
		}
	};
}

/** Keyboard: moves the aim by `amount`, never past the edges. */
export function aimBy(shoot: Shoot, amount: number): Shoot {
	if (shoot.phase !== 'ready') return shoot;
	const aim = Math.max(-AIM_STEP_LIMIT, Math.min(AIM_STEP_LIMIT, shoot.aim + amount));
	return { ...shoot, aim };
}

/** Keyboard: Space goes down, and the power starts to fill. */
export function startCharge(shoot: Shoot): Shoot {
	if (shoot.phase !== 'ready' || shoot.isCharging) return shoot;
	return { ...shoot, isCharging: true, power: 0 };
}

/** Keyboard: Space comes up, and the ball goes with the power so far. */
export function releaseShot(
	shoot: Shoot,
	{ roll, isSlow }: { roll: number; isSlow: boolean }
): Shoot {
	if (!shoot.isCharging) return shoot;
	return takeShot(shoot, {
		aim: shoot.aim,
		power: Math.max(SHOOT.minPower, shoot.power),
		roll,
		isSlow
	});
}

function sway(shoot: Shoot, dt: number, isSlow: boolean): Shoot {
	const keeperX = shoot.keeperX + shoot.keeperDir * (isSlow ? SWAY_SPEED_SLOW : SWAY_SPEED) * dt;
	const keeperDir = keeperX > SWAY_TO ? -1 : keeperX < SWAY_FROM ? 1 : shoot.keeperDir;
	const power = shoot.isCharging
		? Math.min(1, shoot.power + dt / (CHARGE_SECONDS * (isSlow ? SLOW_FACTOR : 1)))
		: shoot.power;
	return { ...shoot, keeperX, keeperDir, power };
}

function land(shoot: Shoot, flight: Flight, isSlow: boolean): Shoot {
	const isSaved = Math.abs(shoot.keeperX - flight.targetX) <= SHOOT.keeperHalf;
	const shots = shoot.shots + 1;
	const goals = flight.isWide || isSaved ? shoot.goals : shoot.goals + 1;
	let say = 'Goal!';
	if (flight.isWide) say = 'Wide. Aim a little closer to the goal.';
	else if (isSaved) {
		say = flight.isSoft
			? 'Saved. A harder shot is harder to stop.'
			: 'Saved! Try the other corner.';
	}
	return {
		...shoot,
		phase: 'wait',
		shots,
		goals,
		flight: { ...flight, t: flight.seconds },
		rest: isSlow ? PAUSE_SECONDS_SLOW : PAUSE_SECONDS,
		say: shots < SHOOT.shots ? `${say} Shot ${String(shots + 1)} of ${String(SHOOT.shots)}.` : say
	};
}

function fly(shoot: Shoot, flight: Flight, dt: number, isSlow: boolean): Shoot {
	const t = flight.t + dt;
	const react = KEEPER_REACT_SECONDS * (isSlow ? SLOW_FACTOR : 1);
	let keeperX = shoot.keeperX;
	if (t > react) {
		const want = Math.max(
			SHOOT.goalLeft + KEEPER_EDGE,
			Math.min(SHOOT.goalRight - KEEPER_EDGE, shoot.wantX)
		);
		const gap = want - keeperX;
		const step = (isSlow ? KEEPER_SPEED_SLOW : KEEPER_SPEED) * dt;
		keeperX += Math.abs(gap) <= step ? gap : Math.sign(gap) * step;
	}
	const moved = { ...shoot, keeperX, flight: { ...flight, t } };
	return t >= flight.seconds ? land(moved, flight, isSlow) : moved;
}

/** Moves the round on by `seconds` (no more than 0.05 counts), slower when `isSlow` is set. */
export function stepShoot(shoot: Shoot, seconds: number, isSlow: boolean): Shoot {
	const dt = Math.min(MAX_STEP_SECONDS, seconds);
	switch (shoot.phase) {
		case 'ready':
			return sway(shoot, dt, isSlow);
		case 'fly':
			return shoot.flight ? fly(shoot, shoot.flight, dt, isSlow) : shoot;
		case 'wait': {
			const rest = shoot.rest - dt;
			if (rest > 0) return { ...shoot, rest };
			if (shoot.shots >= SHOOT.shots) return { ...shoot, phase: 'over', rest: 0 };
			return { ...shoot, flight: undefined, phase: 'ready', aim: 0, power: 0, rest: 0 };
		}
		case 'over':
			return shoot;
		default: {
			const never: never = shoot.phase;
			return never;
		}
	}
}

/** True once the fifth shot has had its pause, so the round can report its goals. */
export function isShootOver(shoot: Shoot): boolean {
	return shoot.phase === 'over';
}
