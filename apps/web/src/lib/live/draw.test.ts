import { createPitch, PITCH_LENGTH, PITCH_WIDTH, toCardId } from '@soccer-cards/game';
import type { Card } from '@soccer-cards/game';
import { expect, test } from 'vitest';
import { drawPitch, GOAL_DEPTH, pitchView, shortSurname } from './draw.ts';
import type { PitchCanvas } from './draw.ts';

interface Call {
	readonly op: string;
	readonly args: readonly (number | string)[];
	readonly fillStyle?: unknown;
	readonly strokeStyle?: unknown;
}

const palette = {
	ink: '#ink',
	home: '#home',
	away: '#away',
	keeper: '#keeper',
	paper: '#paper',
	grass: '#grass'
};

const BASE = { tier: 'base', overall: 70, attack: 70, defence: 60, control: 65 } as const;

const aTeam = (prefix: string): Card[] =>
	(['GK', 'DF', 'DF', 'MF', 'FW'] as const).map((position, i) => ({
		...BASE,
		id: toCardId(`${prefix}-${String(i)}`),
		position
	}));

const names = { 'h-1': 'Alvarez', 'h-2': 'Okafor-Bentley-Smith', 'a-1': 'Brown' };

function drawn(controlled: number | null = 1) {
	const made = createPitch(aTeam('h'), aTeam('a'));
	if (!made.ok) throw new Error('the test pitch is invalid');
	const calls: Call[] = [];
	const styles: Record<string, unknown> = { fillStyle: '', strokeStyle: '' };
	const g = new Proxy(styles, {
		get: (target, key) =>
			typeof key === 'string' && !(key in target)
				? (...args: (number | string)[]) => calls.push({ op: key, args, ...target })
				: target[String(key)]
	}) as unknown as PitchCanvas;
	drawPitch(g, made.value, { widthPx: 1060, heightPx: 600, names, controlled, palette });
	return { calls, state: made.value };
}

const arcs = (calls: readonly Call[], radius: number) =>
	calls.filter((call) => call.op === 'arc' && call.args[2] === radius);

test('scales the pitch to the canvas by its tighter side and centres it', () => {
	const wide = pitchView(2000, 600);
	const narrow = pitchView(530, 600);

	expect(wide.scale).toBe(10);
	expect(narrow.scale).toBe(530 / (PITCH_LENGTH + 2 * GOAL_DEPTH));
	expect(narrow.offsetY).toBe((600 - PITCH_WIDTH * narrow.scale) / 2);
});

test('draws one ring, on the child player only', () => {
	const { calls, state } = drawn(1);

	const at = state.players.home[1]?.pos;
	expect(arcs(calls, 3.4).map((ring) => ring.args.slice(0, 2))).toEqual([[at?.x, at?.y]]);
});

test('draws a filled home dot, an outlined away dot and a keeper colour', () => {
	const { calls } = drawn();

	const dots = calls.flatMap((call, i) =>
		call.op === 'arc' && call.args[2] === 2.1
			? [{ fill: calls[i + 1]?.fillStyle, stroke: calls[i + 2]?.strokeStyle }]
			: []
	);
	expect(dots[1]).toEqual({ fill: '#home', stroke: '#ink' });
	expect(dots[6]).toEqual({ fill: '#paper', stroke: '#away' });
	expect([dots[0]?.fill, dots[5]?.fill]).toEqual(['#keeper', '#keeper']);
});

test('writes each known surname and skips a card with none', () => {
	const written = drawn().calls.filter((call) => call.op === 'fillText');

	expect(written.map((call) => call.args[0])).toEqual(['Alvarez', 'Okafor-Be…', 'Brown']);
});

test('cuts a surname longer than 10 letters with an ellipsis', () => {
	expect(shortSurname('Okafor-Bentley')).toBe('Okafor-Be…');
	expect(shortSurname('Abcdefghij')).toBe('Abcdefghij');
});

test('draws the ball where it is, and both goals', () => {
	const { calls, state } = drawn();

	expect(arcs(calls, 1.3).map((arc) => arc.args.slice(0, 2))).toEqual([
		[state.ball.pos.x, state.ball.pos.y]
	]);
	expect(calls.filter((c) => c.op === 'fillRect' && c.args[2] === GOAL_DEPTH)).toHaveLength(2);
});

test('strokes both penalty boxes, 12 deep and 24 wide, centred on the goals', () => {
	const boxes = drawn().calls.filter((c) => c.op === 'strokeRect' && c.args[2] === 12);

	expect(boxes.map((box) => box.args)).toEqual([
		[0, 18, 12, 24],
		[PITCH_LENGTH - 12, 18, 12, 24]
	]);
});

test('cuts a surname on whole letters, never inside an accent or an emoji', () => {
	const decomposed = 'JoséFernandez';
	const emoji = 'AB\u{1F600}'.repeat(5);

	expect(shortSurname('Étienne-Beaulieu')).toBe('Étienne-B…');
	expect(shortSurname(decomposed)).toBe('JoséFerna…');
	expect(shortSurname(emoji)).toBe('AB\u{1F600}AB\u{1F600}AB\u{1F600}…');
});

test('keeps a surname of exactly 10 letters with an accent whole', () => {
	expect(shortSurname('Étienne-Be')).toBe('Étienne-Be');
	expect(shortSurname('JoséFernan')).toBe('JoséFernan');
});

test('draws no ring when the child has no player', () => {
	expect(arcs(drawn(null).calls, 3.4)).toEqual([]);
});
