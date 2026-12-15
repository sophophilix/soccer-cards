import { gsap } from 'gsap';
import { prefersStill } from './motion.ts';

// The coin counter's roll, pop and ring of sparks, as the prototype's setCoins and sparkRing
// draw them. Only transform and opacity move. docs/design/brand-kit.md lists the timings.

/** Timings in seconds. The roll, the pop and the sparks all end within 1s. */
const COIN_MOTION = { roll: 0.32, rollGap: 0.05, bump: 0.42, sparks: 8, sparkTime: 0.65 } as const;
const BUMP_SCALE = 1.25;
const SPARK_REACH_PX = 34;

interface DigitPlan {
	char: string;
	/** The digit it replaces: '' when the number grew a place, undefined when this one stays. */
	old: string | undefined;
	delay: number;
}

interface RollPlan {
	digits: DigitPlan[];
	moves: boolean;
	/** 1 rolls up and -1 rolls down. */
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
		const rolls = moves && old !== char;
		return {
			char,
			old: rolls ? old : undefined,
			delay: rolls ? fromRight * COIN_MOTION.rollGap : 0
		};
	});
	const up = from !== null && to > from;
	return { digits, moves, direction: up ? 1 : -1, celebrate: up };
}

function sparkRing(box: HTMLElement): void {
	const { sparks, sparkTime } = COIN_MOTION;
	for (let index = 0; index < sparks; index += 1) {
		const angle = (index / sparks) * Math.PI * 2;
		const x = Math.cos(angle) * SPARK_REACH_PX * 1.5;
		const y = Math.sin(angle) * SPARK_REACH_PX;
		const spark = document.createElement('span');
		spark.className = 'spark';
		spark.setAttribute('aria-hidden', 'true');
		box.append(spark);
		gsap.set(spark, { scale: 0.4 });
		gsap.to(spark, {
			keyframes: [
				{ x, y, scale: 1, duration: sparkTime * 0.6, ease: 'power2.out' },
				{ x: x * 1.15, y: y * 1.15, scale: 0.2, opacity: 0, duration: sparkTime * 0.4 }
			],
			onComplete: () => {
				spark.remove();
			}
		});
	}
}

function rollDigit(digit: DigitPlan, cell: HTMLElement, dir: 1 | -1): void {
	if (digit.old === undefined) return;
	const { roll } = COIN_MOTION;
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
	const options = { yPercent: dir * 100, opacity: 0, duration: roll, delay: digit.delay };
	gsap.from(cell.firstElementChild, { ...options, ease: 'back.out(1.7)' });
}

/**
 * Shows `to` in `roll`. When it differs from `from`, the changed digits roll and the pill `box`
 * pops, and a win adds a ring of sparks. A new call stops the one before, so changes never queue.
 */
export function showCoins(
	box: HTMLElement,
	roll: HTMLElement,
	from: number | null,
	to: number
): void {
	const plan = planRoll(from, to);
	const still = prefersStill();
	gsap.killTweensOf([box, ...box.querySelectorAll('*')]);
	for (const spark of box.querySelectorAll('.spark')) spark.remove();
	gsap.set(box, { clearProps: 'transform' });
	roll.replaceChildren();
	for (const digit of plan.digits) {
		const cell = document.createElement('span');
		cell.className = 'dg';
		cell.append(document.createElement('span'));
		cell.firstElementChild?.append(digit.char);
		roll.append(cell);
		if (plan.moves && !still) rollDigit(digit, cell, plan.direction);
	}
	if (!plan.moves || still) return;
	gsap.to(box, {
		keyframes: [
			{ scale: BUMP_SCALE, duration: COIN_MOTION.bump * 0.35, ease: 'power2.out' },
			{ scale: 1, duration: COIN_MOTION.bump * 0.65, ease: 'back.out(1.7)' }
		],
		clearProps: 'transform'
	});
	if (plan.celebrate) sparkRing(box);
}
