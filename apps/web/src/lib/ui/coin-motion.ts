import { gsap } from 'gsap';
import { prefersStill } from './motion.ts';

// The coin counter's roll, pop and ring of sparks, as the prototype's setCoins and sparkRing
// draw them. Only transform moves on a digit, because faded text fails contrast. docs/design/brand-kit.md lists the timings.

/** Timings in seconds. The roll, the pop and the sparks all end within 1s. */
const COIN_MOTION = { roll: 0.32, rollGap: 0.05, bump: 0.42, sparks: 8, sparkTime: 0.65 } as const;
const BUMP_SCALE = 1.25;
const SPARK_REACH_PX = 34;

interface DigitPlan {
	char: string;
	old: string | undefined;
	delay: number;
}

interface RollPlan {
	digits: DigitPlan[];
	moves: boolean;
	direction: 1 | -1;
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

/** How long the roll, the pop and the sparks of a plan run in all, in seconds. */
export function motionSeconds(plan: RollPlan): number {
	const rolls = plan.digits.filter((digit) => digit.old !== undefined);
	const rollEnd = Math.max(0, ...rolls.map((digit) => digit.delay + COIN_MOTION.roll));
	return plan.celebrate ? Math.max(rollEnd, COIN_MOTION.bump, COIN_MOTION.sparkTime) : rollEnd;
}

// The timer that clears each box's `data-rolling` mark, so a new change can replace it.
const marks = new WeakMap<HTMLElement, gsap.core.Tween>();

/** Marks `box` as moving until `seconds` pass, so a scan can wait for the settled counter. */
function markRolling(box: HTMLElement, seconds: number): void {
	marks.get(box)?.kill();
	delete box.dataset.rolling;
	if (seconds <= 0) return;
	box.dataset.rolling = '';
	marks.set(
		box,
		gsap.delayedCall(seconds, () => {
			delete box.dataset.rolling;
		})
	);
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
		ghost.dataset.digit = digit.old;
		cell.append(ghost);
		gsap.to(ghost, {
			yPercent: -dir * 100,
			duration: roll,
			delay: digit.delay,
			ease: 'back.out(1.7)',
			onComplete: () => {
				ghost.remove();
			}
		});
	}
	gsap.from(cell.firstElementChild, {
		yPercent: dir * 100,
		duration: roll,
		delay: digit.delay,
		ease: 'back.out(1.7)'
	});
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
	markRolling(box, plan.moves && !still ? motionSeconds(plan) : 0);
	roll.replaceChildren();
	for (const digit of plan.digits) {
		const cell = document.createElement('span');
		cell.className = 'dg';
		cell.append(document.createElement('span'));
		cell.firstElementChild?.append(digit.char);
		roll.append(cell);
		if (plan.moves && !still) rollDigit(digit, cell, plan.direction);
	}
	if (!plan.celebrate || still) return;
	gsap.to(box, {
		keyframes: [
			{ scale: BUMP_SCALE, duration: COIN_MOTION.bump * 0.35, ease: 'power2.out' },
			{ scale: 1, duration: COIN_MOTION.bump * 0.65, ease: 'back.out(1.7)' }
		],
		clearProps: 'transform'
	});
	sparkRing(box);
}
