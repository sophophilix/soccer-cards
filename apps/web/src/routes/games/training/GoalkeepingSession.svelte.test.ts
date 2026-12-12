import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import GoalkeepingSession from './GoalkeepingSession.svelte';

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
});
afterEach(() => {
	vi.useRealTimers();
});

const press = (field: Element, name: string): void => {
	field.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
};

async function start() {
	const onFinish = vi.fn();
	const screen = await render(GoalkeepingSession, { onFinish });
	const field = screen.getByRole('application').element();
	await vi.advanceTimersByTimeAsync(100);
	return { screen, field, onFinish };
}

type Screen = Awaited<ReturnType<typeof start>>['screen'];

const keeperAt = (screen: Screen): string | null =>
	screen.getByTestId('keeper').element().getAttribute('transform');

test('a round by keyboard reports its points once, as the chip shows them', async () => {
	const { screen, field, onFinish } = await start();
	await expect.element(screen.getByText('Shot 1 of 8 · Saves 0')).toBeVisible();

	for (let shot = 0; shot < 8; shot += 1) {
		press(field, 'ArrowLeft');
		await vi.advanceTimersByTimeAsync(4500);
	}
	await vi.advanceTimersByTimeAsync(5000);

	expect(onFinish).toHaveBeenCalledTimes(1);
	const points: unknown = onFinish.mock.calls[0]?.[0];
	await expect.element(screen.getByText(`Shot 8 of 8 · Saves ${String(points)}`)).toBeVisible();
	expect(points).toBeGreaterThanOrEqual(0);
	expect(points).toBeLessThanOrEqual(8);
});

test('a hidden page pauses the round, and showing it carries on', async () => {
	const { screen, field } = await start();
	press(field, 'ArrowRight');
	await vi.advanceTimersByTimeAsync(100);
	const before = keeperAt(screen);
	const state = vi.spyOn(document, 'visibilityState', 'get');
	state.mockReturnValue('hidden');
	document.dispatchEvent(new Event('visibilitychange'));
	await vi.advanceTimersByTimeAsync(5000);
	const hidden = keeperAt(screen);
	state.mockReturnValue('visible');
	document.dispatchEvent(new Event('visibilitychange'));
	await vi.advanceTimersByTimeAsync(300);

	expect(hidden).toBe(before);
	expect(keeperAt(screen)).not.toBe(before);
	state.mockRestore();
});

test('leaving mid-round reports nothing', async () => {
	const { screen, field, onFinish } = await start();
	press(field, 'ArrowLeft');
	await screen.unmount();
	await vi.advanceTimersByTimeAsync(60_000);

	expect(onFinish).not.toHaveBeenCalled();
});

test('with reduced motion the shot flies more slowly', async () => {
	const fast = await start();
	await vi.advanceTimersByTimeAsync(4000);
	await expect.element(fast.screen.getByText(/Shot 2 of 8 · Saves/)).toBeVisible();
	await fast.screen.unmount();

	const media = vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
	const slow = await start();
	await vi.advanceTimersByTimeAsync(4000);

	await expect.element(slow.screen.getByText(/Shot 1 of 8 · Saves/)).toBeVisible();
	media.mockRestore();
});

test('a swipe dives the keeper and a tap does not', async () => {
	const { screen, field } = await start();
	const box = field.getBoundingClientRect();
	const init = { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true };
	const x = box.left + box.width / 2;
	const y = box.top + box.height / 2;
	const rest = keeperAt(screen);
	field.dispatchEvent(new PointerEvent('pointerdown', { ...init, clientX: x, clientY: y }));
	field.dispatchEvent(new PointerEvent('pointermove', { ...init, clientX: x + 3, clientY: y }));
	await vi.advanceTimersByTimeAsync(400);
	expect(keeperAt(screen)).toBe(rest);

	field.dispatchEvent(new PointerEvent('pointermove', { ...init, clientX: x + 60, clientY: y }));
	await vi.advanceTimersByTimeAsync(400);
	expect(keeperAt(screen)).not.toBe(rest);
});

test('a second pointer neither dives nor takes over the swipe', async () => {
	const { screen, field } = await start();
	const box = field.getBoundingClientRect();
	const x = box.left + box.width / 2;
	const y = box.top + box.height / 2;
	const second = { bubbles: true, cancelable: true, pointerId: 2, isPrimary: false };
	const first = { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true };
	const rest = keeperAt(screen);
	field.dispatchEvent(new PointerEvent('pointerdown', { ...second, clientX: x, clientY: y }));
	field.dispatchEvent(new PointerEvent('pointermove', { ...second, clientX: x + 60, clientY: y }));
	await vi.advanceTimersByTimeAsync(400);
	expect(keeperAt(screen)).toBe(rest);

	field.dispatchEvent(new PointerEvent('pointerdown', { ...first, clientX: x, clientY: y }));
	field.dispatchEvent(new PointerEvent('pointermove', { ...first, clientX: x + 60, clientY: y }));
	await vi.advanceTimersByTimeAsync(400);
	expect(keeperAt(screen)).not.toBe(rest);
});

test('a held arrow key does not dive', async () => {
	const { screen, field } = await start();
	const rest = keeperAt(screen);
	field.dispatchEvent(
		new KeyboardEvent('keydown', {
			key: 'ArrowLeft',
			repeat: true,
			bubbles: true,
			cancelable: true
		})
	);
	await vi.advanceTimersByTimeAsync(400);
	expect(keeperAt(screen)).toBe(rest);

	press(field, 'ArrowLeft');
	await vi.advanceTimersByTimeAsync(400);
	expect(keeperAt(screen)).not.toBe(rest);
});
