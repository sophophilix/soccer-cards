import { createPitch, toCardId } from '@soccer-cards/game';
import type { Card, PitchState, Position } from '@soccer-cards/game';
import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import LivePitch from './LivePitch.svelte';

const aCard = (id: string, position: Position): Card => ({
	id: toCardId(id),
	tier: 'base',
	position,
	overall: 70,
	attack: 70,
	defence: 60,
	control: 65
});

const team = (prefix: string): Card[] => [
	aCard(`${prefix}-0`, 'GK'),
	aCard(`${prefix}-1`, 'DF'),
	aCard(`${prefix}-2`, 'DF'),
	aCard(`${prefix}-3`, 'MF'),
	aCard(`${prefix}-4`, 'FW')
];

function aPitch(): PitchState {
	const made = createPitch(team('h'), team('a'));
	if (!made.ok) throw new Error('the test pitch is invalid');
	return made.value;
}

/** A context whose `fillText` calls are kept, so a test can see what was drawn. */
function aContext() {
	const texts: string[] = [];
	const noop = (): void => undefined;
	const g = {
		setTransform: noop,
		clearRect: noop,
		fillRect: noop,
		strokeRect: noop,
		beginPath: noop,
		moveTo: noop,
		lineTo: noop,
		arc: noop,
		fill: noop,
		stroke: noop,
		strokeText: noop,
		fillText: (text: string) => texts.push(text),
		fillStyle: '',
		strokeStyle: '',
		lineWidth: 0,
		globalAlpha: 1,
		font: '',
		textAlign: '',
		lineJoin: ''
	};
	return { g, texts };
}

const names = { 'h-1': 'Alvarez' };

test('the canvas has the pitch label', async () => {
	const { g } = aContext();
	const screen = await render(LivePitch, {
		pitch: aPitch(),
		names,
		controlled: 1,
		contextOf: () => g
	});

	await expect
		.element(
			screen.getByLabelText('Pitch. You attack the right goal. The text below says what happens.')
		)
		.toBeInTheDocument();
});

test('draws the state it is given on an animation frame', async () => {
	const { g, texts } = aContext();
	await render(LivePitch, { pitch: aPitch(), names, controlled: 1, contextOf: () => g });

	await expect.poll(() => texts).toContain('Alvarez');
});

test('draws again when the state changes', async () => {
	const { g, texts } = aContext();
	const screen = await render(LivePitch, {
		pitch: aPitch(),
		names,
		controlled: 1,
		contextOf: () => g
	});
	await expect.poll(() => texts.length).toBeGreaterThan(0);
	const before = texts.length;

	await screen.rerender({ pitch: aPitch(), names, controlled: 1, contextOf: () => g });

	await expect.poll(() => texts.length).toBeGreaterThan(before);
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
});
