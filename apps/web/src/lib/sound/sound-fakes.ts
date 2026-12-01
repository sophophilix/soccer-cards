import { createSoundSettings } from './settings.svelte.ts';
import { createSound } from './sound.svelte.ts';
import type { ContextLike, OscillatorLike } from './sound.svelte.ts';

class FakeOscillator implements OscillatorLike {
	type: OscillatorType = 'sine';
	hz = 0;
	frequency = {
		setValueAtTime: (value: number) => {
			this.hz = value;
		}
	};
	onended: (() => void) | null = null;
	started = false;
	stopped = false;
	connect = () => undefined;
	disconnect = () => undefined;
	start = () => {
		this.started = true;
	};
	// Like the browser, a stop at a later time is only booked. Stopping at 0 stops it now.
	stop = (when: number) => {
		if (when <= 0) this.stopped = true;
	};
}

/** A fake audio context that records every oscillator it makes. */
class FakeContext implements ContextLike {
	currentTime = 0;
	destination = {};
	state: ContextLike['state'] = 'running';
	resumes = 0;
	rejectResume = false;
	resume(): Promise<void> {
		this.resumes += 1;
		return this.rejectResume ? Promise.reject(new Error('blocked')) : Promise.resolve();
	}
	readonly oscillators: FakeOscillator[] = [];
	readonly sources: { loop: boolean; buffer: { size: number }; stopped: boolean }[] = [];
	createBufferSource() {
		const source = {
			buffer: null,
			loop: false,
			onended: null,
			stopped: false,
			connect: () => undefined,
			disconnect: () => undefined,
			stop: (when: number) => {
				if (when <= 0) source.stopped = true;
			},
			start: () => {
				this.sources.push(source as never);
			}
		};
		return source as never;
	}
	decodeAudioData(data: ArrayBuffer): Promise<object> {
		return Promise.resolve({ duration: 3, size: data.byteLength });
	}
	createOscillator(): FakeOscillator {
		const oscillator = new FakeOscillator();
		this.oscillators.push(oscillator);
		return oscillator;
	}
	readonly events: { kind: string; value: number; time: number }[] = [];
	createGain() {
		const log = (kind: string) => (value: number, time: number) => {
			this.events.push({ kind, value, time });
		};
		return {
			gain: {
				setValueAtTime: log('set'),
				linearRampToValueAtTime: log('ramp'),
				cancelScheduledValues: () => undefined
			},
			connect: () => undefined,
			disconnect: () => undefined
		};
	}
	/** Ramps of the music and dip gains. A note's own envelope ramps to the floor, so it is left out. */
	get ramps(): { value: number; time: number }[] {
		return this.events
			.filter((e) => e.kind === 'ramp' && e.value !== 0.0001)
			.map(({ value, time }) => ({ value, time }));
	}
	get running(): FakeOscillator[] {
		return this.oscillators.filter((o) => o.started && !o.stopped);
	}
}

const COMMENTARY_LIST_PATH = '/api/v1/commentary.json';
/** The fake lines. A clip's fake file is `CLIP_BASE` bytes plus its place here. */
export const CLIP_IDS = ['lead-a', 'second-a', 'lead-b', 'second-b', 'goal-call'] as const;
const CLIP_BASE = 1000;

export async function settle(): Promise<void> {
	for (let turn = 0; turn < 30; turn += 1) await Promise.resolve();
}

export function setup(
	options: {
		noAudio?: boolean;
		hidden?: boolean;
		throws?: boolean;
		suspended?: boolean;
		withFiles?: boolean;
		commentary?: boolean;
		missingClip?: string;
	} = {}
) {
	const context = new FakeContext();
	if (options.suspended === true) context.state = 'suspended';
	const input = new EventTarget();
	const timers: { fn: () => void; due: number; cancelled: boolean }[] = [];
	const page = { hidden: options.hidden ?? false, events: new EventTarget() };
	let contexts = 0;
	const sound = createSound({
		settings: createSoundSettings(() => undefined),
		createContext: () => {
			contexts += 1;
			if (options.throws === true) throw new Error('no audio');
			return options.noAudio === true ? undefined : context;
		},
		input,
		...((options.withFiles === true || options.commentary === true) && {
			fetchFile: (path: string) => {
				const clip = CLIP_IDS.findIndex((id) => path === `/api/v1/commentary/${id}.mp3`);
				if (clip >= 0 && CLIP_IDS[clip] === options.missingClip)
					return Promise.reject(new Error('404'));
				const lines = CLIP_IDS.map((id) => ({ id, uri: `commentary/${id}.mp3` }));
				return Promise.resolve({
					ok: true,
					json: () =>
						Promise.resolve(
							path === COMMENTARY_LIST_PATH
								? { lines }
								: { sounds: [{ role: 'music-match', uri: 'sounds/m.mp3' }] }
						),
					arrayBuffer: () =>
						Promise.resolve(new ArrayBuffer(clip >= 0 ? CLIP_BASE + clip : path.length))
				});
			}
		}),
		later: (fn, ms) => {
			const timer = { fn, due: context.currentTime + ms / 1000, cancelled: false };
			timers.push(timer);
			return () => {
				timer.cancelled = true;
			};
		},
		page: { isHidden: () => page.hidden, events: page.events }
	});
	sound.listen();
	return {
		context,
		input,
		sound,
		contexts: () => contexts,
		/** Moves the clock on and runs the timers that fall due. */
		elapse(seconds: number) {
			context.currentTime += seconds;
			for (const t of timers) {
				if (t.cancelled || t.due > context.currentTime) continue;
				t.cancelled = true;
				t.fn();
			}
		},
		/** The lines that have started, in order. */
		heard: () =>
			context.sources
				.filter((p) => p.buffer.size >= CLIP_BASE)
				.map((p) => CLIP_IDS[p.buffer.size - CLIP_BASE]),
		/** The lines that were stopped before they ended. */
		cut: () =>
			context.sources
				.filter((p) => p.buffer.size >= CLIP_BASE && p.stopped)
				.map((p) => CLIP_IDS[p.buffer.size - CLIP_BASE]),
		key: () => input.dispatchEvent(new Event('keydown')),
		tap: () => input.dispatchEvent(new Event('pointerdown')),
		setHidden(hidden: boolean) {
			page.hidden = hidden;
			page.events.dispatchEvent(new Event('visibilitychange'));
		}
	};
}
