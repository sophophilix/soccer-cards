import { gsap } from 'gsap';
import { prefersStill } from './motion.ts';

// The pack's build-up and tear, as the prototype's chargePack, relaxPack and tear keyframes
// draw them. Only transform and opacity move. docs/design/brand-kit.md lists the timings.

/** Timings in seconds. The whole tear stays under 1.2s. */
const PACK_MOTION = {
	charge: 0.5,
	release: 0.35,
	shake: 0.5,
	rip: 0.5,
	ripDelay: 0.4,
	drop: 0.3,
	dropDelay: 0.8,
	fly: 0.32
} as const;

/** The packs held down right now, so a release only eases back a pack that was charged. */
const charged = new WeakSet<HTMLElement>();

function seamOf(pack: HTMLElement): HTMLElement | null {
	return pack.querySelector<HTMLElement>('.seam');
}

/** A held pack shakes harder and glows at the seam. */
export function chargePack(pack: HTMLElement): void {
	if (prefersStill()) return;
	charged.add(pack);
	gsap.killTweensOf(pack);
	gsap.to(pack, {
		keyframes: [
			{ scale: 0.96, rotation: -2, duration: PACK_MOTION.charge * 0.25 },
			{ scale: 0.97, rotation: 3, duration: PACK_MOTION.charge * 0.25 },
			{ scale: 0.99, rotation: -4, duration: PACK_MOTION.charge * 0.25 },
			{ scale: 1, rotation: 4, duration: PACK_MOTION.charge * 0.25 }
		],
		ease: 'power1.in'
	});
	const seam = seamOf(pack);
	if (seam) {
		gsap.to(seam, {
			opacity: 1,
			scaleX: 1.15,
			scaleY: 1.6,
			duration: PACK_MOTION.charge,
			ease: 'power1.in'
		});
	}
}

/** Lifting the finger before the tear eases the pack back and dims the glow. */
export function relaxPack(pack: HTMLElement): void {
	if (!charged.delete(pack)) return;
	gsap.killTweensOf(pack);
	gsap.to(pack, { rotation: 0, scale: 1, duration: PACK_MOTION.release, ease: 'back.out(1.7)' });
	const seam = seamOf(pack);
	if (seam) {
		gsap.killTweensOf(seam);
		gsap.to(seam, { opacity: 0, scaleX: 0.3, scaleY: 1, duration: PACK_MOTION.release });
	}
}

/** Builds up from wherever the pack is, tears the strip off and drops the pack. Resolves when it's gone, at once with reduced motion. */
export function tearPack(pack: HTMLElement): Promise<void> {
	if (prefersStill()) return Promise.resolve();
	charged.delete(pack);
	const strip = pack.querySelector<HTMLElement>('.strip');
	const seam = seamOf(pack);
	gsap.killTweensOf([pack, strip, seam]);
	return new Promise((done) => {
		const timeline = gsap.timeline({
			onComplete: () => {
				done();
			}
		});
		timeline.to(pack, {
			keyframes: [
				{ rotation: -5, scale: 1.03, duration: PACK_MOTION.shake * 0.25 },
				{ rotation: 6.5, scale: 1.05, duration: PACK_MOTION.shake * 0.25 },
				{ rotation: -8, scale: 1.08, duration: PACK_MOTION.shake * 0.25 },
				{ rotation: 0, scale: 1.08, duration: PACK_MOTION.shake * 0.25 }
			],
			ease: 'sine.inOut'
		});
		if (seam) {
			timeline.to(
				seam,
				{ opacity: 1, scaleX: 1.15, scaleY: 1.6, duration: PACK_MOTION.shake, ease: 'power1.in' },
				0
			);
		}
		if (strip) {
			timeline.to(
				strip,
				{
					xPercent: 110,
					yPercent: -520,
					rotation: 70,
					opacity: 0,
					duration: PACK_MOTION.rip,
					ease: 'power2.out'
				},
				PACK_MOTION.ripDelay
			);
		}
		timeline.to(
			pack,
			{
				y: 160,
				rotation: 10,
				scale: 0.7,
				opacity: 0,
				duration: PACK_MOTION.drop,
				ease: 'power1.in'
			},
			PACK_MOTION.dropDelay
		);
	});
}

/** Sends the face-up card to one side (1 right, -1 left). A copy flies, so the next card is in place at once. */
export function flyAside(card: HTMLElement, direction: 1 | -1): void {
	const spot = card.parentElement;
	if (prefersStill() || !spot) return;
	for (const old of spot.querySelectorAll('.leaving')) {
		gsap.killTweensOf(old);
		old.remove();
	}
	const copy = card.cloneNode(true);
	if (!(copy instanceof HTMLElement)) return;
	copy.classList.add('leaving');
	copy.setAttribute('aria-hidden', 'true');
	copy.inert = true;
	spot.append(copy);
	gsap.to(copy, {
		xPercent: direction * 115,
		yPercent: -8,
		rotation: direction * 18,
		opacity: 0,
		duration: PACK_MOTION.fly,
		ease: 'power1.in',
		onComplete: () => {
			copy.remove();
		}
	});
}
