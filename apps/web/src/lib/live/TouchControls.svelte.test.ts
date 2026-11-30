import { expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import TouchControls from './TouchControls.svelte';

async function aRender() {
	const onMove = vi.fn();
	const onAction = vi.fn();
	const onPause = vi.fn();
	const screen = await render(TouchControls, { onMove, onAction, onPause });
	const stick = screen.getByRole('group', { name: 'Move stick' }).element();
	/** Fires a pointer event `fx` and `fy` stick-radii from the stick's centre. */
	const touch = (type: string, fx: number, fy: number): void => {
		const box = stick.getBoundingClientRect();
		stick.dispatchEvent(
			new PointerEvent(type, {
				bubbles: true,
				pointerId: 1,
				clientX: box.left + box.width / 2 + (fx * box.width) / 2,
				clientY: box.top + box.height / 2 + (fy * box.height) / 2
			})
		);
	};
	return { screen, onMove, onAction, onPause, touch };
}

test('Pass, Shoot and Switch give their actions and Pause asks to pause', async () => {
	const { screen, onAction, onPause } = await aRender();
	for (const name of ['Pass', 'Shoot', 'Switch', 'Pause']) {
		await screen.getByRole('button', { name }).click();
	}

	expect([onAction.mock.calls, onPause.mock.calls.length]).toEqual([
		[['pass'], ['shoot'], ['switch']],
		1
	]);
});

test('every button has a visible label and a 44 pixel target', async () => {
	const { screen } = await aRender();

	const sizes = screen
		.getByRole('button')
		.elements()
		.map((button) => {
			const box = button.getBoundingClientRect();
			return [button.textContent.trim(), box.width >= 44 && box.height >= 44];
		});

	expect(sizes).toEqual([
		['Pass', true],
		['Shoot', true],
		['Switch', true],
		['Pause', true]
	]);
});

test.each([
	['right', 1, 0, 1, 0],
	['up', 0, -1, 0, -1],
	['past the edge', 3, 0, 1, 0],
	['the middle', 0.05, 0.05, 0, 0]
])('pushing the stick %s gives its direction', async (_name, fx, fy, x, y) => {
	const { onMove, touch } = await aRender();
	touch('pointerdown', fx, fy);

	expect(onMove).toHaveBeenLastCalledWith({ x, y });
});

test.each(['pointerup', 'pointercancel'])('%s stops the move', async (type) => {
	const { onMove, touch } = await aRender();
	touch('pointerdown', 1, 0);
	touch(type, 1, 0);

	expect(onMove).toHaveBeenLastCalledWith({ x: 0, y: 0 });
});
