import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import DribblingSession from './DribblingSession.svelte';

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
	const screen = await render(DribblingSession, { onFinish });
	const field = screen.getByRole('application').element();
	await vi.advanceTimersByTimeAsync(100);
	return { screen, field, onFinish };
}

type Screen = Awaited<ReturnType<typeof start>>['screen'];

const playerY = (screen: Screen): number => {
	const transform = screen.getByTestId('player').element().getAttribute('transform') ?? '';
	return Number(/translate\(\S+ (\S+)\)/.exec(transform)?.[1]);
};

test('a round by keyboard reports its points once, as the chip shows them', async () => {
	const { screen, field, onFinish } = await start();
	await expect.element(screen.getByText('Cones 0 of 10')).toBeVisible();

	key(field, 'keydown', 'ArrowUp');
	await vi.advanceTimersByTimeAsync(20_000);

	expect(onFinish).toHaveBeenCalledTimes(1);
	const points: unknown = onFinish.mock.calls[0]?.[0];
	await expect.element(screen.getByText(`Cones ${String(points)} of 10`)).toBeVisible();
	expect(points).toBeGreaterThanOrEqual(0);
	expect(points).toBeLessThanOrEqual(10);
});

test('a hidden page pauses the round, and showing it lets the child run again', async () => {
	const { screen, field } = await start();
	key(field, 'keydown', 'ArrowUp');
	await vi.advanceTimersByTimeAsync(300);
	const before = playerY(screen);
	const state = vi.spyOn(document, 'visibilityState', 'get');
	state.mockReturnValue('hidden');
	document.dispatchEvent(new Event('visibilitychange'));
	await vi.advanceTimersByTimeAsync(3000);
	const hidden = playerY(screen);
	state.mockReturnValue('visible');
	document.dispatchEvent(new Event('visibilitychange'));
	key(field, 'keydown', 'ArrowUp');
	await vi.advanceTimersByTimeAsync(300);

	expect(hidden).toBe(before);
	expect(playerY(screen)).toBeLessThan(before);
	state.mockRestore();
});

test('leaving mid-round reports nothing', async () => {
	const { screen, field, onFinish } = await start();
	key(field, 'keydown', 'ArrowUp');
	await screen.unmount();
	await vi.advanceTimersByTimeAsync(60_000);

	expect(onFinish).not.toHaveBeenCalled();
});

test('with reduced motion the player runs more slowly', async () => {
	const fast = await start();
	const from = playerY(fast.screen);
	key(fast.field, 'keydown', 'ArrowUp');
	await vi.advanceTimersByTimeAsync(1000);
	const fastRun = from - playerY(fast.screen);
	await fast.screen.unmount();

	const media = vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
	const slow = await start();
	key(slow.field, 'keydown', 'ArrowUp');
	await vi.advanceTimersByTimeAsync(1000);
	const slowRun = from - playerY(slow.screen);

	expect(slowRun).toBeGreaterThan(0);
	expect(slowRun).toBeLessThan(fastRun * 0.75);
	media.mockRestore();
});

test('a window that loses focus lets go of a held key', async () => {
	const { screen, field } = await start();
	key(field, 'keydown', 'ArrowUp');
	await vi.advanceTimersByTimeAsync(300);
	window.dispatchEvent(new Event('blur'));
	const before = playerY(screen);
	await vi.advanceTimersByTimeAsync(1000);

	expect(playerY(screen)).toBe(before);
});

test('a held finger runs towards it and a second finger is ignored', async () => {
	const { screen, field } = await start();
	const box = field.getBoundingClientRect();
	const at = (id: number, fx: number, fy: number, isPrimary: boolean) => ({
		bubbles: true,
		cancelable: true,
		pointerId: id,
		isPrimary,
		clientX: box.left + box.width * fx,
		clientY: box.top + box.height * fy
	});
	const before = playerY(screen);
	field.dispatchEvent(new PointerEvent('pointerdown', at(1, 0.5, 0.1, true)));
	field.dispatchEvent(new PointerEvent('pointerdown', at(2, 0.5, 0.95, false)));
	await vi.advanceTimersByTimeAsync(500);

	expect(playerY(screen)).toBeLessThan(before);
});
