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

/** The tiers a lucky card can have. */
export type LuckyTier = 'RARE' | 'LEGEND' | 'ICON';

/** How long each tier's burst runs before its card flips by itself, in milliseconds. */
export const ANNOUNCE_MS = { RARE: 1100, LEGEND: 1200, ICON: 1300 } as const satisfies Record<
	LuckyTier,
	number
>;

/** A Legend shakes the stack twice, each shake this long, in seconds. */
const SHAKE_S = 0.6;

/** Every effect is gone by then, in seconds. */
const ANNOUNCE_END = 1.8;

const announcing = new WeakMap<HTMLElement, () => void>();

function addBurst(timeline: gsap.core.Timeline, burst: Element, tier: LuckyTier): void {
	if (tier === 'RARE') {
		// The ring grows fast and stays bright, then fades at the end of each pulse.
		timeline.fromTo(
			burst,
			{ scale: 1 },
			{ scale: 1.3, duration: 0.55, ease: 'power3.out', repeat: 1 },
			0
		);
		timeline.fromTo(
			burst,
			{ opacity: 1 },
			{ opacity: 0, duration: 0.55, ease: 'power2.in', repeat: 1 },
			0
		);
	} else if (tier === 'LEGEND') {
		timeline.fromTo(
			burst,
			{ opacity: 1, scale: 0.3 },
			{ opacity: 0, scale: 1.2, duration: 0.8, ease: 'power3.out' },
			0
		);
	} else {
		timeline.set(burst, { opacity: 0, scale: 0.4, rotation: 0 }, 0);
		timeline.to(
			burst,
			{
				keyframes: [
					{ opacity: 1, scale: 1, rotation: 40, duration: 0.27 },
					{ opacity: 0.9, rotation: 120, duration: 0.99 },
					{ opacity: 0, rotation: 200, duration: 0.54 }
				],
				ease: 'none'
			},
			0
		);
	}
}

/**
 * Glows the stack in the lucky card's tier colour with a burst. The box holds a `.glow` and a
 * `.burst`. A Legend also shakes `deck`, the face-down stack. Resolves when the effects are gone,
 * at once with reduced motion or after `stopAnnounce`.
 */
export function announceDeck(box: HTMLElement, tier: LuckyTier, deck?: HTMLElement): Promise<void> {
	if (prefersStill()) return Promise.resolve();
	announcing.get(box)?.();
	const glow = box.querySelector('.glow');
	const burst = box.querySelector('.burst');
	return new Promise((done) => {
		const timeline = gsap.timeline({ onComplete: done });
		announcing.set(box, () => {
			timeline.kill();
			gsap.set(deck ? [...box.children, deck] : [...box.children], { clearProps: 'all' });
			announcing.delete(box);
			done();
		});
		if (glow) {
			// The glow holds for two thirds of the time, then fades.
			timeline.fromTo(
				glow,
				{ opacity: tier === 'RARE' ? 0.8 : 0.9 },
				{ opacity: 0, duration: ANNOUNCE_END * 0.35, ease: 'none' },
				ANNOUNCE_END * 0.65
			);
			if (tier === 'ICON') {
				timeline.fromTo(
					glow,
					{ rotation: 0 },
					{ rotation: 216, duration: ANNOUNCE_END, ease: 'none' },
					0
				);
			}
		}
		if (burst) addBurst(timeline, burst, tier);
		if (deck && tier === 'LEGEND') {
			timeline.to(
				deck,
				{
					keyframes: [
						{ rotation: -2.5 },
						{ rotation: 2.5 },
						{ rotation: -1.5 },
						{ rotation: 1.5 },
						{ rotation: 0 }
					].map((step) => ({
						...step,
						duration: SHAKE_S / 5
					})),
					ease: 'sine.inOut',
					repeat: 1,
					clearProps: 'transform'
				},
				0
			);
		}
	});
}

/** Stops the Legend shake at once and leaves the stack at rest. The glow carries on. */
export function stopShake(deck: HTMLElement): void {
	gsap.killTweensOf(deck);
	gsap.set(deck, { clearProps: 'transform' });
}

/** Ends an announcement's effects now, such as when the player skips. */
export function stopAnnounce(box: HTMLElement): void {
	announcing.get(box)?.();
}
