import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import JugglingSession from './JugglingSession.svelte';

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
});
afterEach(() => {
	vi.useRealTimers();
});

/** Lets the ball wait and fall into the band: 2 seconds with normal motion puts it near the middle. */
const intoBand = (): Promise<unknown> => vi.advanceTimersByTimeAsync(2000);

const press = (field: Element, init: KeyboardEventInit = {}): void => {
	field.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, ...init }));
};

const tap = (field: Element): void => {
	field.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
};

test('Space keeps the ball when it is in the window', async () => {
	const onFinish = vi.fn();
	const screen = await render(JugglingSession, { onFinish });
	const field = screen.getByRole('application').element();
	await intoBand();
	press(field);

	await expect.element(screen.getByText('Keeps 1 of 10')).toBeVisible();
	expect(onFinish).not.toHaveBeenCalled();
});

test('a key held down counts once', async () => {
	const screen = await render(JugglingSession, { onFinish: vi.fn() });
	const field = screen.getByRole('application').element();
	await intoBand();
	press(field);
	press(field, { repeat: true });

	await expect.element(screen.getByText('Keeps 1 of 10')).toBeVisible();
	await expect.element(screen.getByRole('status')).toHaveTextContent('1 kept up.');
});

test('two taps in one frame count once', async () => {
	const screen = await render(JugglingSession, { onFinish: vi.fn() });
	const field = screen.getByRole('application').element();
	await intoBand();
	tap(field);
	tap(field);

	await expect.element(screen.getByText('Keeps 1 of 10')).toBeVisible();
});

test('a tap too early drops the ball and reports the points once the round ends', async () => {
	const onFinish = vi.fn();
	const screen = await render(JugglingSession, { onFinish });
	const field = screen.getByRole('application').element();
	await vi.advanceTimersByTimeAsync(1100);
	press(field);

	await expect.element(screen.getByText('Too early. The ball dropped. 0 keeps.')).toBeVisible();
	await vi.advanceTimersByTimeAsync(2000);
	expect(onFinish).toHaveBeenCalledExactlyOnceWith(0);
});

test('a hidden page pauses the round and showing it carries on', async () => {
	const onFinish = vi.fn();
	const screen = await render(JugglingSession, { onFinish });
	const field = screen.getByRole('application').element();
	await vi.advanceTimersByTimeAsync(1100);
	const state = vi.spyOn(document, 'visibilityState', 'get');
	state.mockReturnValue('hidden');
	document.dispatchEvent(new Event('visibilitychange'));
	await vi.advanceTimersByTimeAsync(10_000);
	state.mockReturnValue('visible');
	document.dispatchEvent(new Event('visibilitychange'));
	await vi.advanceTimersByTimeAsync(900);
	press(field);

	await expect.element(screen.getByText('Keeps 1 of 10')).toBeVisible();
	expect(onFinish).not.toHaveBeenCalled();
	state.mockRestore();
});

test('leaving mid-round reports nothing', async () => {
	const onFinish = vi.fn();
	const screen = await render(JugglingSession, { onFinish });
	await vi.advanceTimersByTimeAsync(1100);
	await screen.unmount();
	await vi.advanceTimersByTimeAsync(10_000);

	expect(onFinish).not.toHaveBeenCalled();
});
