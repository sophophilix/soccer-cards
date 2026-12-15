import { gsap } from 'gsap';
import { prefersStill } from './motion.ts';

// The coin counter's roll, pop and ring of sparks, as the prototype's setCoins and sparkRing
// draw them. Only transform and opacity move. docs/design/brand-kit.md lists the timings.

/** Timings in seconds, and the size of the pop and the ring. The whole thing ends within 1s. */
const COIN_MOTION = {
	roll: 0.32,
	rollGap: 0.05,
	bump: 0.42,
	bumpScale: 1.25,
	sparks: 8,
	sparkTime: 0.65,
	sparkReachPx: 34
} as const;

/** One digit of the new number, and the digit it replaces when it changes. */
export interface DigitPlan {
	char: string;
	/** The old digit, '' when the number grew a place, undefined when this digit stays. */
	old: string | undefined;
	delay: number;
}

export interface RollPlan {
	digits: DigitPlan[];
	moves: boolean;
	/** 1 rolls up, -1 rolls down. */
	direction: 1 | -1;
	/** Only a win is celebrated. Spending coins never is. */
	celebrate: boolean;
}

/** Works out which digits roll, in which direction, and whether the change is celebrated. */
export function planRoll(from: number | null, to: number): RollPlan {
	const next = String(to);
	const before = from === null ? '' : String(from);
	const moves = from !== null && from !== to;
	const digits = Array.from(next).map((char, index) => {
		const fromRight = next.length - 1 - index;
		const old = before.charAt(before.length - 1 - fromRight);
		const changed = moves && old !== char;
		return {
			char,
			old: changed ? old : undefined,
			delay: changed ? fromRight * COIN_MOTION.rollGap : 0
		};
	});
	const up = from !== null && to > from;
	return { digits, moves, direction: up ? 1 : -1, celebrate: up };
}

function sparkRing(box: HTMLElement): void {
	const { sparks, sparkReachPx, sparkTime } = COIN_MOTION;
	for (let index = 0; index < sparks; index += 1) {
		const angle = (index / sparks) * Math.PI * 2;
		const x = Math.cos(angle) * sparkReachPx * 1.5;
		const y = Math.sin(angle) * sparkReachPx;
		const spark = document.createElement('span');
		spark.className = 'spark';
		spark.setAttribute('aria-hidden', 'true');
		box.append(spark);
		gsap.set(spark, { x: 0, y: 0, scale: 0.4, opacity: 1 });
		gsap.to(spark, {
			keyframes: [
				{ x, y, scale: 1, duration: sparkTime * 0.6, ease: 'power2.out' },
				{
					x: x * 1.15,
					y: y * 1.15,
					scale: 0.2,
					opacity: 0,
					duration: sparkTime * 0.4,
					ease: 'none'
				}
			],
			onComplete: () => {
				spark.remove();
			}
		});
	}
}

function rollDigit(digit: DigitPlan, cell: HTMLElement, current: HTMLElement, dir: 1 | -1): void {
	const { roll } = COIN_MOTION;
	if (digit.old === undefined) return;
	if (digit.old !== '') {
		const ghost = document.createElement('span');
		ghost.className = 'ghost';
		ghost.setAttribute('aria-hidden', 'true');
		ghost.textContent = digit.old;
		cell.append(ghost);
		gsap.to(ghost, {
			yPercent: -dir * 100,
			opacity: 0,
			duration: roll,
			delay: digit.delay,
			ease: 'power2.in',
			onComplete: () => {
				ghost.remove();
			}
		});
	}
	gsap.from(current, {
		yPercent: dir * 100,
		opacity: 0,
		duration: roll,
		delay: digit.delay,
		ease: 'back.out(1.7)'
	});
}

/**
 * Shows `to` in `roll` and, when it differs from `from`, rolls the changed digits and pops the
 * pill `box`. A win also sends out a ring of sparks. A new call stops the one before it, so fast
 * changes never queue.
 */
export function showCoins(
	box: HTMLElement,
	roll: HTMLElement,
	from: number | null,
	to: number
): void {
	const plan = planRoll(from, to);
	const stale = [...roll.querySelectorAll('*'), ...box.querySelectorAll('.spark'), box];
	gsap.killTweensOf(stale);
	for (const spark of box.querySelectorAll('.spark')) spark.remove();
	gsap.set(box, { clearProps: 'transform' });
	roll.replaceChildren();
	const still = prefersStill();
	for (const digit of plan.digits) {
		const cell = document.createElement('span');
		cell.className = 'dg';
		const current = document.createElement('span');
		current.textContent = digit.char;
		cell.append(current);
		roll.append(cell);
		if (plan.moves && !still) rollDigit(digit, cell, current, plan.direction);
	}
	if (!plan.moves || still) return;
	gsap.to(box, {
		keyframes: [
			{ scale: COIN_MOTION.bumpScale, duration: COIN_MOTION.bump * 0.35, ease: 'power2.out' },
			{ scale: 1, duration: COIN_MOTION.bump * 0.65, ease: 'back.out(1.7)' }
		],
		onComplete: () => {
			gsap.set(box, { clearProps: 'transform' });
		}
	});
	if (plan.celebrate) sparkRing(box);
}
