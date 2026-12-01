import type { ParamLike } from './fades.ts';

/** The part of an oscillator the module uses. The browser's own oscillator fits it. */
export interface OscillatorLike {
	type: OscillatorType;
	readonly frequency: { setValueAtTime(value: number, time: number): unknown };
	onended: ((event: Event) => void) | null;
	connect(destination: object): unknown;
	disconnect(): unknown;
	start(when: number): void;
	stop(when: number): void;
}
export interface BufferSourceLike {
	buffer: object | null;
	loop: boolean;
	onended: ((event: Event) => void) | null;
	connect(destination: object): unknown;
	disconnect(): unknown;
	start(when: number): void;
	stop(when: number): void;
}
interface GainLike {
	readonly gain: ParamLike;
	connect(destination: object): unknown;
	disconnect(): unknown;
}
export interface ContextLike {
	readonly currentTime: number;
	readonly destination: object;
	readonly state: string;
	resume(): Promise<void>;
	createOscillator(): OscillatorLike;
	createGain(): GainLike;
	createBufferSource?(): BufferSourceLike;
	decodeAudioData?(data: ArrayBuffer): Promise<object>;
}
