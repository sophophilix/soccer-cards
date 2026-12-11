import { expect, test } from 'vitest';
import {
	aimBy,
	isOnBall,
	isShootOver,
	releaseShot,
	SHOOT,
	startCharge,
	startShoot,
	stepShoot,
	swipeShot,
	takeShot,
	type Shoot
} from './shooting.ts';

const STEP = 0.05;

function run(shoot: Shoot, seconds: number, slow = false): Shoot {
	let now = shoot;
	for (let t = 0; t < seconds; t += STEP) now = stepShoot(now, STEP, slow);
	return now;
}

/** Takes one shot at `aim` and lets it land. A roll of 0 means the keeper reads it. */
function shootAndLand(aim: number, power: number, roll: number): Shoot {
	return run(takeShot(startShoot(), { aim, power, roll, isSlow: false }), 1.2);
}

/** Takes `count` shots that all score, each after the last has landed. */
function playGoals(count: number): Shoot {
	let shoot = startShoot();
	for (let shot = 0; shot < count; shot += 1) {
		shoot = run(takeShot(run(shoot, 3), { aim: -0.7, power: 1, roll: 0, isSlow: false }), 3);
	}
	return shoot;
}

/** Presses right `times` times. */
function aimRepeatedly(times: number): Shoot {
	let shoot = startShoot();
	for (let n = 0; n < times; n += 1) shoot = aimBy(shoot, 0.1);
	return shoot;
}

test('a swipe straight up is a straight shot, and a quicker one is harder', () => {
	const slow = swipeShot(0, -100, 200);
	const quick = swipeShot(0, -100, 40);

	expect(slow.aim).toBeCloseTo(0);
	expect(quick.power).toBeGreaterThan(slow.power);
	expect(quick.power).toBe(1);
});

test('a swipe to the right aims right and one to the left aims left', () => {
	expect(swipeShot(60, -100, 200).aim).toBeGreaterThan(0);
	expect(swipeShot(-60, -100, 200).aim).toBeLessThan(0);
});

test('a swipe never has less than the softest power', () => {
	expect(swipeShot(0, -30, 5000).power).toBe(SHOOT.minPower);
});

test('a tap is a soft shot straight ahead', () => {
	expect(swipeShot(2, -3, 80)).toEqual({ aim: 0, power: SHOOT.minPower });
});

test('a swipe away from the goal is a soft shot straight ahead', () => {
	expect(swipeShot(10, 90, 50)).toEqual({ aim: 0, power: SHOOT.minPower });
});

test('a shot aimed past the post is wide', () => {
	const miss = swipeShot(100, -5, 200);
	const result = shootAndLand(miss.aim, miss.power, 0);

	expect(Math.abs(miss.aim)).toBeGreaterThan(1);
	expect(result.goals).toBe(0);
	expect(result.shots).toBe(1);
	expect(result.say).toMatch(/Wide/);
});

test('a swipe only starts on the ball', () => {
	expect(isOnBall(SHOOT.ballX + 5, SHOOT.ballY - 5)).toBe(true);
	expect(isOnBall(40, 40)).toBe(false);
});

test('a shot past the keeper is a goal', () => {
	const result = shootAndLand(-0.7, 1, 0);

	expect(result.goals).toBe(1);
	expect(result.say).toMatch(/^Goal!/);
});

test('a shot at the keeper is saved', () => {
	const result = shootAndLand(0, 1, 0);

	expect(result.goals).toBe(0);
	expect(result.shots).toBe(1);
	expect(result.say).toMatch(/Saved/);
});

test('the keeper can misread a soft shot the other way', () => {
	const misread = shootAndLand(0.8, 0.25, 0.99);

	expect(misread.goals).toBe(1);
});

test('five shots end the round with its goals', () => {
	const afterFour = playGoals(SHOOT.shots - 1);
	const last = run(takeShot(run(afterFour, 3), { aim: -0.7, power: 1, roll: 0, isSlow: false }), 3);

	expect(isShootOver(afterFour)).toBe(false);
	expect(isShootOver(last)).toBe(true);
	expect(last.goals).toBe(5);
});

test('a second shot is refused while the ball is flying', () => {
	const flying = takeShot(startShoot(), { aim: 0, power: 1, roll: 0, isSlow: false });

	expect(takeShot(flying, { aim: 1, power: 1, roll: 0, isSlow: false })).toBe(flying);
});

test('the keyboard aims in steps and stops at the edges', () => {
	expect(aimBy(startShoot(), 0.1).aim).toBeCloseTo(0.1);
	expect(aimRepeatedly(30).aim).toBe(1);
});

test('holding Space fills the power, and letting go shoots with it', () => {
	const charging = run(startCharge(startShoot()), 0.6);
	const shot = releaseShot(charging, { roll: 0, isSlow: false });

	expect(charging.power).toBeGreaterThan(0.4);
	expect(shot.phase).toBe('fly');
});

test('with reduced motion the power fills and the keeper moves more slowly', () => {
	const quick = run(startCharge(startShoot()), 0.6);
	const slow = run(startCharge(startShoot()), 0.6, true);

	expect(slow.power).toBeLessThan(quick.power);
	expect(Math.abs(run(startShoot(), 0.5, true).keeperX - SHOOT.ballX)).toBeLessThan(
		Math.abs(run(startShoot(), 0.5).keeperX - SHOOT.ballX)
	);
});

test('with reduced motion the ball takes longer to land', () => {
	const quick = run(takeShot(startShoot(), { aim: 0, power: 1, roll: 0, isSlow: false }), 0.5);
	const slow = run(takeShot(startShoot(), { aim: 0, power: 1, roll: 0, isSlow: true }), 0.5, true);

	expect(quick.phase).not.toBe('fly');
	expect(slow.phase).toBe('fly');
});
