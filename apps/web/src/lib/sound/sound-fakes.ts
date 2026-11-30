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
	createOscillator(): FakeOscillator {
		const oscillator = new FakeOscillator();
		this.oscillators.push(oscillator);
		return oscillator;
	}
	createGain() {
		return {
			gain: { setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined },
			connect: () => undefined,
			disconnect: () => undefined
		};
	}
	get running(): FakeOscillator[] {
		return this.oscillators.filter((o) => o.started && !o.stopped);
	}
}

export function setup(
	options: { noAudio?: boolean; hidden?: boolean; throws?: boolean; suspended?: boolean } = {}
) {
	const context = new FakeContext();
	if (options.suspended === true) context.state = 'suspended';
	const input = new EventTarget();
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
		page: { isHidden: () => page.hidden, events: page.events }
	});
	sound.listen();
	return {
		context,
		input,
		sound,
		contexts: () => contexts,
		key: () => input.dispatchEvent(new Event('keydown')),
		tap: () => input.dispatchEvent(new Event('pointerdown')),
		setHidden(hidden: boolean) {
			page.hidden = hidden;
			page.events.dispatchEvent(new Event('visibilitychange'));
		}
	};
}
