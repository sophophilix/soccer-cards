import { createPitch, toCardId } from '@soccer-cards/game';
import type { Card, PitchState } from '@soccer-cards/game';
import { expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import LivePitch from './LivePitch.svelte';

const BASE = { tier: 'base', overall: 70, attack: 70, defence: 60, control: 65 } as const;

const aTeam = (prefix: string): Card[] =>
	(['GK', 'DF', 'DF', 'MF', 'FW'] as const).map((position, i) => ({
		...BASE,
		id: toCardId(`${prefix}-${String(i)}`),
		position
	}));

function aPitch(): PitchState {
	const made = createPitch(aTeam('h'), aTeam('a'));
	if (!made.ok) throw new Error('the test pitch is invalid');
	return made.value;
}

function aSpiedCanvas() {
	const fillText = vi.fn();
	const contextOf = (canvas: HTMLCanvasElement) => {
		const g = canvas.getContext('2d');
		if (g !== null) vi.spyOn(g, 'fillText').mockImplementation(fillText);
		return g;
	};
	return { contextOf, fillText };
}

const names = { 'h-1': 'Alvarez' };

test('labels the canvas and draws the state it is given on an animation frame', async () => {
	const { contextOf, fillText } = aSpiedCanvas();
	const screen = await render(LivePitch, { pitch: aPitch(), names, controlled: 1, contextOf });

	await expect
		.element(
			screen.getByLabelText('Pitch. You attack the right goal. The text below says what happens.')
		)
		.toBeInTheDocument();
	await vi.waitFor(() => {
		expect(fillText).toHaveBeenCalledWith('Alvarez', expect.any(Number), expect.any(Number));
	});
});

test('draws again when the state changes', async () => {
	const { contextOf, fillText } = aSpiedCanvas();
	const screen = await render(LivePitch, { pitch: aPitch(), names, controlled: 1, contextOf });
	await vi.waitFor(() => {
		expect(fillText).toHaveBeenCalled();
	});
	const before = fillText.mock.calls.length;

	await screen.rerender({ pitch: aPitch(), names, controlled: 2, contextOf });

	await vi.waitFor(() => {
		expect(fillText.mock.calls.length).toBeGreaterThan(before);
	});
});

test('shows a short message and draws nothing without a 2D context', async () => {
	const screen = await render(LivePitch, {
		pitch: aPitch(),
		names,
		controlled: 1,
		contextOf: () => null
	});

	await expect
		.element(screen.getByText('This browser cannot show the live match.'))
		.toBeInTheDocument();
	await expect.element(screen.getByLabelText(/^Pitch\./)).not.toBeInTheDocument();
});
