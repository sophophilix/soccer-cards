import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ShootingSession from './ShootingSession.svelte';

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
});
afterEach(() => {
	vi.useRealTimers();
});

const key = (field: Element, type: 'keydown' | 'keyup', name: string): void => {
	field.dispatchEvent(new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true }));
};

async function start() {
	const onFinish = vi.fn();
	const screen = await render(ShootingSession, { onFinish });
	const field = screen.getByRole('application').element();
	await vi.advanceTimersByTimeAsync(100);
	return { screen, field, onFinish };
}

test('holding Space and letting go shoots one shot', async () => {
	const { screen, field, onFinish } = await start();
	await expect.element(screen.getByText('Shot 1 of 5 · Goals 0')).toBeVisible();

	key(field, 'keydown', ' ');
	await vi.advanceTimersByTimeAsync(600);
	key(field, 'keyup', ' ');
	await vi.advanceTimersByTimeAsync(2500);

	await expect.element(screen.getByText(/Shot 2 of 5 · Goals/)).toBeVisible();
	expect(onFinish).not.toHaveBeenCalled();
});

test('a swipe that starts away from the ball does not shoot', async () => {
	const { screen, field } = await start();
	const box = field.getBoundingClientRect();
	const init = { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true };
	field.dispatchEvent(
		new PointerEvent('pointerdown', { ...init, clientX: box.left + 10, clientY: box.top + 10 })
	);
	field.dispatchEvent(
		new PointerEvent('pointerup', { ...init, clientX: box.left + 10, clientY: box.top - 80 })
	);
	await vi.advanceTimersByTimeAsync(2500);

	await expect.element(screen.getByText('Shot 1 of 5 · Goals 0')).toBeVisible();
});

const power = (screen: Awaited<ReturnType<typeof start>>['screen']): number =>
	Number(
		screen.getByRole('progressbar', { name: 'Power' }).element().getAttribute('aria-valuenow')
	);

test('a hidden page pauses the round, and showing it carries on', async () => {
	const { screen, field } = await start();
	key(field, 'keydown', ' ');
	await vi.advanceTimersByTimeAsync(300);
	const before = power(screen);
	const state = vi.spyOn(document, 'visibilityState', 'get');
	state.mockReturnValue('hidden');
	document.dispatchEvent(new Event('visibilitychange'));
	await vi.advanceTimersByTimeAsync(5000);
	const hidden = power(screen);
	state.mockReturnValue('visible');
	document.dispatchEvent(new Event('visibilitychange'));
	await vi.advanceTimersByTimeAsync(300);

	expect(before).toBeGreaterThan(0);
	expect(hidden).toBe(before);
	expect(power(screen)).toBeGreaterThan(before);
	state.mockRestore();
});

test('leaving mid-round reports nothing', async () => {
	const { screen, field, onFinish } = await start();
	key(field, 'keydown', ' ');
	await screen.unmount();
	await vi.advanceTimersByTimeAsync(10_000);

	expect(onFinish).not.toHaveBeenCalled();
});

/** One keyboard shot: hold Space for `holdMs`, let go, and wait for the ball and the pause. */
async function kick(field: Element, holdMs: number): Promise<void> {
	key(field, 'keydown', ' ');
	await vi.advanceTimersByTimeAsync(holdMs);
	key(field, 'keyup', ' ');
	await vi.advanceTimersByTimeAsync(3000);
}

async function playRound(field: Element): Promise<void> {
	for (const holdMs of [300, 400, 500, 600, 700]) await kick(field, holdMs);
}

test('a round by keyboard reports its goals once, as the chip shows them', async () => {
	const { screen, field, onFinish } = await start();
	await playRound(field);
	await vi.advanceTimersByTimeAsync(5000);

	expect(onFinish).toHaveBeenCalledTimes(1);
	const goals: unknown = onFinish.mock.calls[0]?.[0];
	await expect.element(screen.getByText(`Shot 5 of 5 · Goals ${String(goals)}`)).toBeVisible();
	expect(goals).toBeGreaterThanOrEqual(0);
	expect(goals).toBeLessThanOrEqual(5);
});

test('with reduced motion the power fills more slowly', async () => {
	const media = vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
	const { screen, field } = await start();
	key(field, 'keydown', ' ');
	await vi.advanceTimersByTimeAsync(600);

	expect(power(screen)).toBeLessThan(30);
	media.mockRestore();
});

const onBall = (field: Element, up = 0): { clientX: number; clientY: number } => {
	const box = field.getBoundingClientRect();
	return {
		clientX: box.left + box.width / 2,
		clientY: box.top + (box.height * 180) / 220 - up
	};
};
const touchInit = { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true };

test('a swipe from the ball towards the goal takes a shot', async () => {
	const { screen, field } = await start();
	field.dispatchEvent(new PointerEvent('pointerdown', { ...touchInit, ...onBall(field) }));
	field.dispatchEvent(new PointerEvent('pointerup', { ...touchInit, ...onBall(field, 80) }));
	await vi.advanceTimersByTimeAsync(3000);

	await expect.element(screen.getByText(/Shot 2 of 5 · Goals/)).toBeVisible();
});

test('the pointer is captured on the ball and not away from it', async () => {
	const { field } = await start();
	const capture = vi.spyOn(field, 'setPointerCapture').mockImplementation(() => undefined);
	field.dispatchEvent(new PointerEvent('pointerdown', { ...touchInit, clientX: 0, clientY: 0 }));
	expect(capture).not.toHaveBeenCalled();
	field.dispatchEvent(new PointerEvent('pointerdown', { ...touchInit, ...onBall(field) }));
	expect(capture).toHaveBeenCalledExactlyOnceWith(1);
});

test('a second pointer pressed on the ball neither shoots nor takes over the swipe', async () => {
	const { screen, field } = await start();
	field.dispatchEvent(new PointerEvent('pointerdown', { ...touchInit, ...onBall(field) }));
	const second = { ...touchInit, pointerId: 2 };
	field.dispatchEvent(new PointerEvent('pointerdown', { ...second, ...onBall(field) }));
	field.dispatchEvent(new PointerEvent('pointerup', { ...second, ...onBall(field, 80) }));
	await vi.advanceTimersByTimeAsync(3000);
	await expect.element(screen.getByText('Shot 1 of 5 · Goals 0')).toBeVisible();

	field.dispatchEvent(new PointerEvent('pointerup', { ...touchInit, ...onBall(field, 80) }));
	await vi.advanceTimersByTimeAsync(3000);
	await expect.element(screen.getByText(/Shot 2 of 5 · Goals/)).toBeVisible();
});

test('a held Space charges once and keeps charging', async () => {
	const { screen, field } = await start();
	key(field, 'keydown', ' ');
	await vi.advanceTimersByTimeAsync(300);
	const before = power(screen);
	field.dispatchEvent(
		new KeyboardEvent('keydown', { key: ' ', repeat: true, bubbles: true, cancelable: true })
	);
	await vi.advanceTimersByTimeAsync(100);

	expect(before).toBeGreaterThan(0);
	expect(power(screen)).toBeGreaterThan(before);
});
