import { createPitch, PITCH_LENGTH, PITCH_WIDTH, toCardId } from '@soccer-cards/game';
import type { Card, PitchState, Position } from '@soccer-cards/game';
import { expect, test } from 'vitest';
import { drawPitch, GOAL_DEPTH, pitchView, shortSurname } from './draw.ts';
import type { PitchPalette } from './draw.ts';

interface Call {
	readonly op: string;
	readonly args: readonly (number | string)[];
	readonly fillStyle: string;
	readonly strokeStyle: string;
	readonly lineWidth: number;
}

/** A context that records each call with the styles in force when it was made. */
function aRecorder() {
	const calls: Call[] = [];
	const style = { fillStyle: '', strokeStyle: '', lineWidth: 0, globalAlpha: 1 };
	const record =
		(op: string) =>
		(...args: (number | string)[]): void => {
			calls.push({
				op,
				args,
				fillStyle: style.fillStyle,
				strokeStyle: style.strokeStyle,
				lineWidth: style.lineWidth
			});
		};
	const g = Object.assign(style, {
		font: '',
		textAlign: '',
		lineJoin: '',
		setTransform: record('setTransform'),
		clearRect: record('clearRect'),
		fillRect: record('fillRect'),
		strokeRect: record('strokeRect'),
		beginPath: record('beginPath'),
		moveTo: record('moveTo'),
		lineTo: record('lineTo'),
		arc: record('arc'),
		fill: record('fill'),
		stroke: record('stroke'),
		fillText: record('fillText'),
		strokeText: record('strokeText')
	});
	return { g, calls };
}

const palette: PitchPalette = {
	ink: '#ink',
	home: '#home',
	away: '#away',
	keeper: '#keeper',
	paper: '#paper',
	grass: '#grass'
};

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

const names = { 'h-1': 'Alvarez', 'h-2': 'Okafor-Bentley-Smith', 'a-1': 'Brown' };

const view = (controlled: number | null = 1) =>
	({ widthPx: 1060, heightPx: 600, names, controlled, palette }) as const;

const DOT_RADIUS = 2.1;
const RING_RADIUS = 3.4;
const BALL_RADIUS = 1.3;

test('scales the pitch to fit a wide canvas by its height', () => {
	const fitted = pitchView(2000, 600);

	expect(fitted.scale).toBe(10);
});

test('scales the pitch to fit a narrow canvas by its width and centres it', () => {
	const fitted = pitchView(530, 600);

	expect(fitted.scale).toBe(530 / (PITCH_LENGTH + 2 * GOAL_DEPTH));
	expect(fitted.offsetY).toBe((600 - PITCH_WIDTH * fitted.scale) / 2);
});

test('keeps the pitch shape at two canvas sizes', () => {
	const small = pitchView(360, 216);
	const large = pitchView(1060, 636);

	expect(small.scale / large.scale).toBeCloseTo(360 / 1060, 6);
});

test('clears the canvas and sets the transform before anything else', () => {
	const { g, calls } = aRecorder();

	drawPitch(g, aPitch(), view());

	expect(calls.slice(0, 2).map((call) => call.op)).toEqual(['setTransform', 'clearRect']);
});

test('draws one ring, on the child player only', () => {
	const { g, calls } = aRecorder();
	const state = aPitch();
	const child = state.players.home[1]?.pos;

	drawPitch(g, state, view(1));

	const rings = calls.filter((call) => call.op === 'arc' && call.args[2] === RING_RADIUS);
	expect(rings.map((ring) => [ring.args[0], ring.args[1]])).toEqual([[child?.x, child?.y]]);
});

test('draws no ring when no player is chosen', () => {
	const { g, calls } = aRecorder();

	drawPitch(g, aPitch(), view(null));

	expect(calls.filter((call) => call.op === 'arc' && call.args[2] === RING_RADIUS)).toHaveLength(0);
});

test('draws a filled home dot and an outlined away dot', () => {
	const { g, calls } = aRecorder();
	const state = aPitch();
	const home = state.players.home[1]?.pos;
	const away = state.players.away[1]?.pos;

	drawPitch(g, state, view());

	const after = (pos: { x: number; y: number } | undefined, op: string) => {
		const at = calls.findIndex(
			(call) =>
				call.op === 'arc' &&
				call.args[0] === pos?.x &&
				call.args[1] === pos.y &&
				call.args[2] === DOT_RADIUS
		);
		return calls.slice(at).find((call) => call.op === op);
	};
	expect(after(home, 'fill')?.fillStyle).toBe('#home');
	expect(after(away, 'fill')?.fillStyle).toBe('#paper');
	expect(after(away, 'stroke')?.strokeStyle).toBe('#away');
});

test('draws each goalkeeper in the keeper colour', () => {
	const { g, calls } = aRecorder();

	drawPitch(g, aPitch(), view());

	expect(calls.filter((call) => call.op === 'fill' && call.fillStyle === '#keeper')).toHaveLength(
		2
	);
});

test('writes each known surname once and skips a card with none', () => {
	const { g, calls } = aRecorder();

	drawPitch(g, aPitch(), view());

	const written = calls.filter((call) => call.op === 'fillText').map((call) => call.args[0]);
	expect(written).toEqual(['Alvarez', 'Okafor-Be…', 'Brown']);
});

test('cuts a surname longer than 10 letters with an ellipsis', () => {
	expect(shortSurname('Okafor-Bentley')).toBe('Okafor-Be…');
});

test('keeps a surname of exactly 10 letters whole', () => {
	expect(shortSurname('Abcdefghij')).toBe('Abcdefghij');
});

test('draws the ball at the ball position', () => {
	const { g, calls } = aRecorder();
	const state = aPitch();

	drawPitch(g, state, view());

	const ball = calls.find((call) => call.op === 'arc' && call.args[2] === BALL_RADIUS);
	expect(ball?.args.slice(0, 2)).toEqual([state.ball.pos.x, state.ball.pos.y]);
});

test('draws both goals and the walls in ink', () => {
	const { g, calls } = aRecorder();

	drawPitch(g, aPitch(), view());

	const goals = calls.filter((call) => call.op === 'fillRect' && call.args[2] === GOAL_DEPTH);
	const walls = calls.filter((call) => call.op === 'stroke' && call.strokeStyle === '#ink');
	expect(goals).toHaveLength(2);
	expect(walls.length).toBeGreaterThan(0);
});
