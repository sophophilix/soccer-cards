import { GOAL_WIDTH, PITCH_LENGTH, PITCH_WIDTH } from '@soccer-cards/game';
import type { PitchState, Side, SurnameBook, Vec } from '@soccer-cards/game';

/** How far each goal reaches behind its line, in pitch units. */
export const GOAL_DEPTH = 3;

const MAX_LETTERS = 10;
const TURN = Math.PI * 2;
const MIDDLE = PITCH_WIDTH / 2;
const GOAL_TOP = MIDDLE - GOAL_WIDTH / 2;
const BOX_DEPTH = 12;
const BOX_WIDTH = 24;
const BOX_TOP = MIDDLE - BOX_WIDTH / 2;

export type PitchCanvas = CanvasRenderingContext2D;

/** The colours the pitch is drawn in, read from the site's tokens. */
type PitchPalette = Readonly<
	Record<'ink' | 'home' | 'away' | 'keeper' | 'paper' | 'grass', string>
>;

export interface PitchDrawing {
	readonly widthPx: number;
	readonly heightPx: number;
	readonly names: SurnameBook;
	readonly controlled: number | null;
	readonly palette: PitchPalette;
}

/** How the pitch and its goals fit a canvas: the biggest size that keeps its shape, centred. */
export function pitchView(widthPx: number, heightPx: number) {
	const spanX = PITCH_LENGTH + 2 * GOAL_DEPTH;
	const scale = Math.min(widthPx / spanX, heightPx / PITCH_WIDTH);
	return {
		scale,
		offsetX: (widthPx - spanX * scale) / 2 + GOAL_DEPTH * scale,
		offsetY: (heightPx - PITCH_WIDTH * scale) / 2
	};
}

/** A surname as it fits under a dot: past 10 letters, it is cut and ends with an ellipsis. */
export function shortSurname(name: string): string {
	const letters = Array.from(new Intl.Segmenter().segment(name), (part) => part.segment);
	return letters.length > MAX_LETTERS ? `${letters.slice(0, MAX_LETTERS - 1).join('')}…` : name;
}

function circle(g: PitchCanvas, at: Vec, radius: number): void {
	g.beginPath();
	g.arc(at.x, at.y, radius, 0, TURN);
}

function drawField(g: PitchCanvas, palette: PitchPalette): void {
	g.fillStyle = palette.grass;
	g.fillRect(0, 0, PITCH_LENGTH, PITCH_WIDTH);
	g.fillStyle = palette.ink;
	g.globalAlpha = 0.1;
	for (let x = 10; x < PITCH_LENGTH; x += 20) g.fillRect(x, 0, 10, PITCH_WIDTH);
	g.globalAlpha = 0.85;
	g.strokeStyle = palette.paper;
	g.lineWidth = 0.4;
	g.strokeRect(0, 0, PITCH_LENGTH, PITCH_WIDTH);
	g.beginPath();
	g.moveTo(PITCH_LENGTH / 2, 0);
	g.lineTo(PITCH_LENGTH / 2, PITCH_WIDTH);
	g.stroke();
	circle(g, { x: PITCH_LENGTH / 2, y: MIDDLE }, 7);
	g.stroke();
	g.strokeRect(0, BOX_TOP, BOX_DEPTH, BOX_WIDTH);
	g.strokeRect(PITCH_LENGTH - BOX_DEPTH, BOX_TOP, BOX_DEPTH, BOX_WIDTH);
	g.fillStyle = palette.paper;
	g.globalAlpha = 0.55;
	g.fillRect(-GOAL_DEPTH, GOAL_TOP, GOAL_DEPTH, GOAL_WIDTH);
	g.fillRect(PITCH_LENGTH, GOAL_TOP, GOAL_DEPTH, GOAL_WIDTH);
	g.globalAlpha = 1;
}

function drawWalls(g: PitchCanvas, palette: PitchPalette): void {
	g.strokeStyle = palette.ink;
	g.lineWidth = 1.4;
	g.beginPath();
	for (const x of [0, PITCH_LENGTH]) {
		g.moveTo(x, 0);
		g.lineTo(x, GOAL_TOP);
		g.moveTo(x, GOAL_TOP + GOAL_WIDTH);
		g.lineTo(x, PITCH_WIDTH);
	}
	for (const y of [0, PITCH_WIDTH]) {
		g.moveTo(0, y);
		g.lineTo(PITCH_LENGTH, y);
	}
	g.stroke();
}

/** Home is a filled dot and away an open one, so colour is never the only signal. */
function drawDot(g: PitchCanvas, at: Vec, side: Side, isKeeper: boolean, p: PitchPalette): void {
	circle(g, at, 2.1);
	g.fillStyle = isKeeper ? p.keeper : side === 'home' ? p.home : p.paper;
	g.fill();
	g.lineWidth = side === 'home' ? 0.5 : 0.9;
	g.strokeStyle = side === 'home' ? p.ink : p.away;
	g.stroke();
}

function drawRing(g: PitchCanvas, at: Vec, p: PitchPalette): void {
	circle(g, at, 3.4);
	g.lineWidth = 0.9;
	g.strokeStyle = p.paper;
	g.stroke();
	g.lineWidth = 0.3;
	g.strokeStyle = p.ink;
	g.stroke();
}

function drawLabel(g: PitchCanvas, at: Vec, name: string, p: PitchPalette): void {
	const text = shortSurname(name);
	g.lineWidth = 0.7;
	g.strokeStyle = p.ink;
	g.strokeText(text, at.x, at.y + 5.4);
	g.fillStyle = p.paper;
	g.fillText(text, at.x, at.y + 5.4);
}

/** Draws one `PitchState` to the canvas, scaled to its size. It never shakes or zooms. */
export function drawPitch(g: PitchCanvas, state: PitchState, drawing: PitchDrawing): void {
	const { widthPx, heightPx, names, controlled, palette } = drawing;
	const { scale, offsetX, offsetY } = pitchView(widthPx, heightPx);
	g.setTransform(1, 0, 0, 1, 0, 0);
	g.clearRect(0, 0, widthPx, heightPx);
	g.setTransform(scale, 0, 0, scale, offsetX, offsetY);
	drawField(g, palette);
	drawWalls(g, palette);
	g.font = `800 ${String(Math.max(2.2, 11 / scale))}px "Saira Condensed", "Arial Narrow", sans-serif`;
	g.textAlign = 'center';
	g.lineJoin = 'round';
	for (const side of ['home', 'away'] as const) {
		state.players[side].forEach((player, index) => {
			drawDot(g, player.pos, side, index === 0, palette);
			if (side === 'home' && index === controlled) drawRing(g, player.pos, palette);
			const name = Object.hasOwn(names, player.id) ? names[player.id] : undefined;
			if (name !== undefined) drawLabel(g, player.pos, name, palette);
		});
	}
	circle(g, state.ball.pos, 1.3);
	g.fillStyle = palette.paper;
	g.fill();
	g.lineWidth = 0.4;
	g.strokeStyle = palette.ink;
	g.stroke();
}
