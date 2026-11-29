import { GOAL_WIDTH, PITCH_LENGTH, PITCH_WIDTH } from '@soccer-cards/game';
import type { PitchState, PlayerRef, Side, SurnameBook, Vec } from '@soccer-cards/game';

/** How far each goal reaches behind its line, in pitch units. */
export const GOAL_DEPTH = 3;

const MAX_SURNAME_LETTERS = 10;
const STRIPES = 10;
const DOT_RADIUS = 2.1;
const RING_RADIUS = 3.4;
const BALL_RADIUS = 1.3;
const LABEL_DROP = 5.4;
const LABEL_PX = 11;
const LABEL_MIN_UNITS = 2.2;
const BOX_DEPTH = 12;
const BOX_WIDTH = 24;
const CENTRE_CIRCLE = 7;
const FULL_TURN = Math.PI * 2;
const MARK_FONT = '800 {size}px "Saira Condensed", "Arial Narrow", sans-serif';

/** The calls `drawPitch` makes, so a test can record them. A canvas context fits it. */
export interface PitchCanvas {
	fillStyle: string | CanvasGradient | CanvasPattern;
	strokeStyle: string | CanvasGradient | CanvasPattern;
	lineWidth: number;
	globalAlpha: number;
	font: string;
	textAlign: CanvasTextAlign;
	lineJoin: CanvasLineJoin;
	setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
	clearRect(x: number, y: number, width: number, height: number): void;
	fillRect(x: number, y: number, width: number, height: number): void;
	strokeRect(x: number, y: number, width: number, height: number): void;
	beginPath(): void;
	moveTo(x: number, y: number): void;
	lineTo(x: number, y: number): void;
	arc(x: number, y: number, radius: number, start: number, end: number): void;
	fill(): void;
	stroke(): void;
	fillText(text: string, x: number, y: number): void;
	strokeText(text: string, x: number, y: number): void;
}

/** The colours the pitch is drawn in, read from the site's tokens. */
export interface PitchPalette {
	readonly ink: string;
	readonly home: string;
	readonly away: string;
	readonly keeper: string;
	readonly paper: string;
	readonly grass: string;
}

export interface PitchDrawing {
	readonly widthPx: number;
	readonly heightPx: number;
	readonly names: SurnameBook;
	/** The home player with the ring, or null for none. */
	readonly controlled: number | null;
	readonly palette: PitchPalette;
}

export interface PitchView {
	/** Canvas pixels for one pitch unit. */
	readonly scale: number;
	readonly offsetX: number;
	readonly offsetY: number;
}

/** How the pitch and its goals fit a canvas: the biggest size that keeps its shape, centred. */
export function pitchView(widthPx: number, heightPx: number): PitchView {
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
	const letters = [...name];
	return letters.length > MAX_SURNAME_LETTERS
		? `${letters.slice(0, MAX_SURNAME_LETTERS - 1).join('')}…`
		: name;
}

function drawGrass(g: PitchCanvas, palette: PitchPalette): void {
	const stripe = PITCH_LENGTH / STRIPES;
	g.fillStyle = palette.grass;
	g.fillRect(0, 0, PITCH_LENGTH, PITCH_WIDTH);
	g.fillStyle = palette.ink;
	g.globalAlpha = 0.1;
	for (let i = 1; i < STRIPES; i += 2) g.fillRect(i * stripe, 0, stripe, PITCH_WIDTH);
	g.globalAlpha = 1;
}

function drawMarkings(g: PitchCanvas, palette: PitchPalette): void {
	const middle = PITCH_WIDTH / 2;
	g.globalAlpha = 0.85;
	g.strokeStyle = palette.paper;
	g.lineWidth = 0.4;
	g.strokeRect(0, 0, PITCH_LENGTH, PITCH_WIDTH);
	g.beginPath();
	g.moveTo(PITCH_LENGTH / 2, 0);
	g.lineTo(PITCH_LENGTH / 2, PITCH_WIDTH);
	g.stroke();
	g.beginPath();
	g.arc(PITCH_LENGTH / 2, middle, CENTRE_CIRCLE, 0, FULL_TURN);
	g.stroke();
	g.strokeRect(0, middle - BOX_WIDTH / 2, BOX_DEPTH, BOX_WIDTH);
	g.strokeRect(PITCH_LENGTH - BOX_DEPTH, middle - BOX_WIDTH / 2, BOX_DEPTH, BOX_WIDTH);
	g.globalAlpha = 1;
}

function drawGoalsAndWalls(g: PitchCanvas, palette: PitchPalette): void {
	const top = (PITCH_WIDTH - GOAL_WIDTH) / 2;
	const bottom = top + GOAL_WIDTH;
	g.fillStyle = palette.paper;
	g.globalAlpha = 0.55;
	g.fillRect(-GOAL_DEPTH, top, GOAL_DEPTH, GOAL_WIDTH);
	g.fillRect(PITCH_LENGTH, top, GOAL_DEPTH, GOAL_WIDTH);
	g.globalAlpha = 1;
	g.strokeStyle = palette.ink;
	g.lineWidth = 1.4;
	g.beginPath();
	for (const x of [0, PITCH_LENGTH]) {
		g.moveTo(x, 0);
		g.lineTo(x, top);
		g.moveTo(x, bottom);
		g.lineTo(x, PITCH_WIDTH);
	}
	g.moveTo(0, 0);
	g.lineTo(PITCH_LENGTH, 0);
	g.moveTo(0, PITCH_WIDTH);
	g.lineTo(PITCH_LENGTH, PITCH_WIDTH);
	g.stroke();
}

function circle(g: PitchCanvas, at: Vec, radius: number): void {
	g.beginPath();
	g.arc(at.x, at.y, radius, 0, FULL_TURN);
}

function drawDot(
	g: PitchCanvas,
	at: Vec,
	side: Side,
	isKeeper: boolean,
	palette: PitchPalette
): void {
	const colour = side === 'home' ? palette.home : palette.away;
	circle(g, at, DOT_RADIUS);
	// The home side is a filled dot, the away side an open one, so colour is not the only signal.
	g.fillStyle = isKeeper ? palette.keeper : side === 'home' ? colour : palette.paper;
	g.fill();
	g.lineWidth = side === 'home' ? 0.5 : 0.9;
	g.strokeStyle = side === 'home' ? palette.ink : colour;
	g.stroke();
}

function drawRing(g: PitchCanvas, at: Vec, palette: PitchPalette): void {
	circle(g, at, RING_RADIUS);
	g.lineWidth = 0.9;
	g.strokeStyle = palette.paper;
	g.stroke();
	g.lineWidth = 0.3;
	g.strokeStyle = palette.ink;
	g.stroke();
}

function drawLabel(g: PitchCanvas, at: Vec, name: string, palette: PitchPalette): void {
	const text = shortSurname(name);
	g.lineWidth = 0.7;
	g.strokeStyle = palette.ink;
	g.strokeText(text, at.x, at.y + LABEL_DROP);
	g.fillStyle = palette.paper;
	g.fillText(text, at.x, at.y + LABEL_DROP);
}

function drawPlayers(
	g: PitchCanvas,
	state: PitchState,
	drawing: PitchDrawing,
	ring: PlayerRef | null
): void {
	for (const side of ['home', 'away'] as const) {
		state.players[side].forEach((player, index) => {
			drawDot(g, player.pos, side, index === 0, drawing.palette);
			if (ring?.side === side && ring.index === index) drawRing(g, player.pos, drawing.palette);
			const name = Object.hasOwn(drawing.names, player.id) ? drawing.names[player.id] : undefined;
			if (name !== undefined) drawLabel(g, player.pos, name, drawing.palette);
		});
	}
}

/** Draws one `PitchState` to the canvas, scaled to its size. It never shakes or zooms. */
export function drawPitch(g: PitchCanvas, state: PitchState, drawing: PitchDrawing): void {
	const { scale, offsetX, offsetY } = pitchView(drawing.widthPx, drawing.heightPx);
	g.setTransform(1, 0, 0, 1, 0, 0);
	g.clearRect(0, 0, drawing.widthPx, drawing.heightPx);
	g.setTransform(scale, 0, 0, scale, offsetX, offsetY);
	drawGrass(g, drawing.palette);
	drawMarkings(g, drawing.palette);
	drawGoalsAndWalls(g, drawing.palette);
	g.font = MARK_FONT.replace('{size}', String(Math.max(LABEL_MIN_UNITS, LABEL_PX / scale)));
	g.textAlign = 'center';
	g.lineJoin = 'round';
	const ring =
		drawing.controlled === null ? null : { side: 'home' as const, index: drawing.controlled };
	drawPlayers(g, state, drawing, ring);
	circle(g, state.ball.pos, BALL_RADIUS);
	g.fillStyle = drawing.palette.paper;
	g.fill();
	g.lineWidth = 0.4;
	g.strokeStyle = drawing.palette.ink;
	g.stroke();
}
