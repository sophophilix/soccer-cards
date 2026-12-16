import { gsap } from 'gsap';
import { afterEach, expect, test, vi } from 'vitest';
import {
	arrive,
	celebrate,
	celebrationOf,
	playShot,
	pop,
	replay,
	prefersStill,
	springBack,
	springButtonsBack,
	tiltToPointer
} from './motion.ts';
import type { ShotScene } from './motion.ts';
import { announceDeck, chargePack, flyAside, relaxPack, stopAnnounce, tearPack } from './pack-motion.ts';

afterEach(() => {
	vi.restoreAllMocks();
	gsap.globalTimeline.clear();
});

/** Stubs the player's motion setting. */
function askForReducedMotion(reduce: boolean): void {
	vi.spyOn(window, 'matchMedia').mockImplementation(
		(query) => ({ matches: reduce, media: query }) as MediaQueryList
	);
}

function aBox(): HTMLElement {
	const box = document.createElement('div');
	document.body.append(box);
	return box;
}

function aGroup(): SVGGElement {
	return document.createElementNS('http://www.w3.org/2000/svg', 'g');
}

function aScene(): ShotScene {
	return {
		ball: aGroup(),
		keeper: aGroup(),
		arms: [aGroup(), aGroup()],
		net: aGroup(),
		word: aBox()
	};
}

test('a player always celebrates the same way', () => {
	expect(celebrationOf('lionel-messi')).toBe(celebrationOf('lionel-messi'));
});

test('every celebration is one the scene knows how to play', () => {
	const moves = new Set(['Knee slide', 'Spin', 'Jump for joy', 'Big wave']);
	const ids = ['lionel-messi', 'erling-haaland', 'bukayo-saka', 'pedri', 'jordan-pickford'];

	for (const id of ids) expect(moves).toContain(celebrationOf(id));
});

test('players do not all share one celebration', () => {
	const ids = ['a', 'bb', 'ccc', 'dddd', 'eeeee', 'ffffff', 'ggggggg', 'hhhhhhhh'];

	expect(new Set(ids.map((id) => celebrationOf(id))).size).toBeGreaterThan(1);
});

function aPack(): HTMLElement {
	const pack = aBox();
	pack.innerHTML = '<span class="strip"></span><span class="seam"></span>';
	return pack;
}

test('a pack tears at once with reduced motion', async () => {
	askForReducedMotion(true);
	const timeline = vi.spyOn(gsap, 'timeline');

	await tearPack(aPack());

	expect(timeline).not.toHaveBeenCalled();
});

test('a pack does not charge or relax with reduced motion', () => {
	askForReducedMotion(true);
	const to = vi.spyOn(gsap, 'to');

	chargePack(aPack());
	relaxPack(aPack());

	expect(to).not.toHaveBeenCalled();
});

test('a held pack charges, and letting go relaxes it', () => {
	askForReducedMotion(false);
	const pack = aPack();
	const to = vi.spyOn(gsap, 'to');

	chargePack(pack);
	const charged = to.mock.calls.length;
	relaxPack(pack);

	expect(charged).toBeGreaterThan(0);
	expect(to.mock.calls.length).toBeGreaterThan(charged);
});

test('letting go of a pack that was not held does nothing', () => {
	askForReducedMotion(false);
	const to = vi.spyOn(gsap, 'to');

	relaxPack(aPack());

	expect(to).not.toHaveBeenCalled();
});

test('a tear takes 1.2 seconds or less and resolves when it ends', async () => {
	askForReducedMotion(false);
	const timeline = vi.spyOn(gsap, 'timeline');

	const done = tearPack(aPack());
	const built = timeline.mock.results[0]?.value as gsap.core.Timeline;
	expect(built.duration()).toBeLessThanOrEqual(1.2);
	built.progress(1);

	await expect(done).resolves.toBeUndefined();
});

test('a replay resolves at once with reduced motion', async () => {
	askForReducedMotion(true);
	const timeline = gsap.timeline({ paused: true });

	await replay(timeline);

	expect(timeline.timeScale()).toBe(1);
});

test('a replay runs slowly without reduced motion', () => {
	askForReducedMotion(false);
	const timeline = gsap.timeline({ paused: true }).to(aBox(), { x: 10, duration: 1 });

	void replay(timeline);

	expect(timeline.timeScale()).toBeLessThan(1);
});

test('a shot ends at once with the word showing under reduced motion', () => {
	askForReducedMotion(true);
	const scene = aScene();

	const timeline = playShot(scene, { aim: 'left', dive: 'right', end: 'goal' });

	expect(timeline.progress()).toBe(1);
	expect(timeline.paused()).toBe(true);
	expect(scene.word.style.opacity).toBe('1');
});

test('a shot starts from the beginning without reduced motion', () => {
	askForReducedMotion(false);
	const scene = aScene();

	const timeline = playShot(scene, { aim: 'left', dive: 'right', end: 'save' });

	expect(timeline.progress()).toBeLessThan(1);
	expect(scene.word.style.opacity).not.toBe('1');
});

test('a card arrives with no tween under reduced motion', () => {
	askForReducedMotion(true);
	const from = vi.spyOn(gsap, 'from');

	arrive(aBox());

	expect(from).not.toHaveBeenCalled();
});

test('a card arrives with a tween without reduced motion', () => {
	askForReducedMotion(false);
	const from = vi.spyOn(gsap, 'from');

	arrive(aBox());

	expect(from).toHaveBeenCalledOnce();
});

test('a banner pops with no tween under reduced motion', () => {
	askForReducedMotion(true);
	const from = vi.spyOn(gsap, 'from');

	pop(aBox());

	expect(from).not.toHaveBeenCalled();
});

test('a banner pops with a tween without reduced motion', () => {
	askForReducedMotion(false);
	const from = vi.spyOn(gsap, 'from');

	pop(aBox());

	expect(from).toHaveBeenCalledOnce();
});

test('a celebration starts no tween under reduced motion', () => {
	askForReducedMotion(true);
	const timeline = vi.spyOn(gsap, 'timeline');

	celebrate(aBox(), [aBox()], 'Spin');

	expect(timeline).not.toHaveBeenCalled();
});

test('a celebration starts a timeline without reduced motion', () => {
	askForReducedMotion(false);
	const timeline = vi.spyOn(gsap, 'timeline');

	celebrate(aBox(), [aBox()], 'Spin');

	expect(timeline).toHaveBeenCalledOnce();
});

test('a card does not tilt toward the pointer under reduced motion', () => {
	askForReducedMotion(true);
	const surface = aBox();
	const onTrack = vi.fn();
	const stop = tiltToPointer(surface, aBox(), onTrack);

	surface.dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 }));

	expect(onTrack).not.toHaveBeenCalled();
	expect(surface.style.getPropertyValue('--mx')).toBe('');
	stop();
});

test('a card tilts toward the pointer without reduced motion', () => {
	askForReducedMotion(false);
	const surface = aBox();
	const onTrack = vi.fn();
	const stop = tiltToPointer(surface, aBox(), onTrack);

	surface.dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 }));

	expect(onTrack).toHaveBeenCalledWith(true);
	stop();
});

test('prefersStill reads the reduced-motion media query', () => {
	askForReducedMotion(true);
	expect(prefersStill()).toBe(true);
	askForReducedMotion(false);
	expect(prefersStill()).toBe(false);
});

test('a released button does not spring with reduced motion', () => {
	askForReducedMotion(true);
	const button = aBox();

	springBack(button, 6);

	expect(gsap.getTweensOf(button)).toHaveLength(0);
});

test('a released button springs from its pressed place back to rest', () => {
	askForReducedMotion(false);
	const button = aBox();

	springBack(button, 6);

	const [tween] = gsap.getTweensOf(button);
	expect(tween?.duration()).toBe(0.35);
	tween?.progress(0);
	expect(gsap.getProperty(button, 'y')).toBe(6);
});

test('a window blur lets go of a held button', () => {
	askForReducedMotion(true);
	const button = aBox();
	button.className = 'btn';
	const stop = springButtonsBack(document);
	button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
	expect(button.hasAttribute('data-pressed')).toBe(true);

	window.dispatchEvent(new Event('blur'));

	expect(button.hasAttribute('data-pressed')).toBe(false);
	stop();
});

test('a page hidden mid-press lets go of the held button', () => {
	askForReducedMotion(true);
	const button = aBox();
	button.className = 'btn';
	const stop = springButtonsBack(document);
	button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
	vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

	document.dispatchEvent(new Event('visibilitychange'));

	expect(button.hasAttribute('data-pressed')).toBe(false);
	stop();
});

test('a second press lets go of the first held button', () => {
	askForReducedMotion(true);
	const first = aBox();
	const second = aBox();
	first.className = 'btn';
	second.className = 'btn';
	const stop = springButtonsBack(document);

	first.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
	second.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));

	expect(first.hasAttribute('data-pressed')).toBe(false);
	expect(second.hasAttribute('data-pressed')).toBe(true);
	stop();
});

test('a disabled button is not pressed', () => {
	askForReducedMotion(true);
	const button = document.createElement('button');
	button.className = 'btn';
	button.disabled = true;
	document.body.append(button);
	const stop = springButtonsBack(document);

	button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));

	expect(button.hasAttribute('data-pressed')).toBe(false);
	stop();
});

test('a second release cancels the first spring', () => {
	askForReducedMotion(false);
	const button = aBox();

	springBack(button, 6);
	springBack(button, 6);

	expect(gsap.getTweensOf(button)).toHaveLength(1);
});

function aCardInASpot(): HTMLElement {
	const spot = aBox();
	const card = document.createElement('div');
	spot.append(card);
	return card;
}

test('a card is not sent aside with reduced motion', () => {
	askForReducedMotion(true);
	const card = aCardInASpot();

	flyAside(card, 1);

	expect(card.parentElement?.querySelectorAll('.leaving')).toHaveLength(0);
});

test('a card sent aside leaves a copy that nobody can reach, and a second tap replaces it', () => {
	askForReducedMotion(false);
	const card = aCardInASpot();

	flyAside(card, 1);
	flyAside(card, -1);

	const copies = card.parentElement?.querySelectorAll('.leaving') ?? [];
	expect(copies).toHaveLength(1);
	expect(copies[0]?.getAttribute('aria-hidden')).toBe('true');
});

function someEffects(): HTMLElement {
	const box = aBox();
	box.innerHTML = '<span class="glow"></span><span class="burst"></span>';
	return box;
}

test.each(['RARE', 'LEGEND', 'ICON'] as const)(
	'the %s announcement is gone by 1.8 seconds',
	async (tier) => {
		askForReducedMotion(false);
		const timeline = vi.spyOn(gsap, 'timeline');
		const box = someEffects();

		const done = announceDeck(box, tier);
		const built = timeline.mock.results[0]?.value as gsap.core.Timeline;
		expect(built.duration()).toBeLessThanOrEqual(1.8);
		built.progress(1);

		await expect(done).resolves.toBeUndefined();
		expect(getComputedStyle(box.querySelector('.glow') as Element).opacity).toBe('0');
		expect(getComputedStyle(box.querySelector('.burst') as Element).opacity).toBe('0');
	}
);

test('a lucky card starts no effect with reduced motion', async () => {
	askForReducedMotion(true);
	const timeline = vi.spyOn(gsap, 'timeline');

	await announceDeck(someEffects(), 'LEGEND');

	expect(timeline).not.toHaveBeenCalled();
});

test('stopping an announcement ends its effects and settles it', async () => {
	askForReducedMotion(false);
	const box = someEffects();

	const done = announceDeck(box, 'ICON');
	stopAnnounce(box);

	await expect(done).resolves.toBeUndefined();
	expect(gsap.getTweensOf(box.children)).toHaveLength(0);
});
