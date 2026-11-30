import { expect, test } from 'vitest';
import { createSoundSettings } from './settings.svelte.ts';
import { createSound } from './sound.svelte.ts';
import type { ContextLike, OscillatorLike } from './sound.svelte.ts';
import { TUNES } from './tones.ts';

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
	readonly sources: { started: number; loop: boolean }[] = [];
	createBufferSource() {
		const source = {
			buffer: null,
			loop: false,
			onended: null,
			connect: () => undefined,
			disconnect: () => undefined,
			stop: () => undefined,
			start: () => {
				this.sources.push(source as never);
			}
		};
		return source as never;
	}
	decodeAudioData(): Promise<object> {
		return Promise.resolve({ duration: 3 });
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

function setup(
	options: {
		noAudio?: boolean;
		hidden?: boolean;
		throws?: boolean;
		suspended?: boolean;
		withFiles?: boolean;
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
		...(options.withFiles === true && {
			fetchFile: (path: string) =>
				Promise.resolve({
					ok: true,
					json: () => Promise.resolve({ sounds: [{ role: 'music-match', uri: 'sounds/m.mp3' }] }),
					arrayBuffer: () => Promise.resolve(new ArrayBuffer(path.length))
				})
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
		key: () => input.dispatchEvent(new Event('keydown')),
		tap: () => input.dispatchEvent(new Event('pointerdown')),
		setHidden(hidden: boolean) {
			page.hidden = hidden;
			page.events.dispatchEvent(new Event('visibilitychange'));
		}
	};
}

test('plays nothing and makes no audio context before the first input', () => {
	const s = setup();

	s.sound.play('goal');
	s.sound.startMusic();

	expect(s.context.oscillators).toHaveLength(0);
	expect(s.contexts()).toBe(0);
});

test('a first input unlocks sound and makes the context once', () => {
	const s = setup();
	s.tap();
	s.input.dispatchEvent(new Event('keydown'));

	s.sound.play('whistle');

	expect(s.context.running.length).toBeGreaterThan(0);
	expect(s.contexts()).toBe(1);
});

test('music asked for before the first input starts at the input', () => {
	const s = setup();
	s.sound.startMusic();

	s.tap();

	expect(s.context.running.length).toBeGreaterThan(0);
});

test('plays no sound while Sounds is off, and none late when it is switched on', () => {
	const s = setup();
	s.tap();
	s.sound.setSounds(false);
	s.sound.play('goal');

	s.sound.setSounds(true);

	expect(s.context.running).toHaveLength(0);
});

test('turning Music off stops the music at once', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();

	s.sound.setMusic(false);
	s.elapse(1.5);

	expect(s.context.running).toHaveLength(0);
});

test('turning Sounds off stops a sound at once and leaves the music', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	const musicRunning = s.context.running.length;
	s.sound.play('goal');

	s.sound.setSounds(false);

	expect(s.context.running).toHaveLength(musicRunning);
});

test('starting the music twice plays one tune', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	const once = s.context.running.length;

	s.sound.startMusic();

	expect(s.context.running).toHaveLength(once);
});

test('the tune goes on into the next bar', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	const before = s.context.oscillators.length;

	s.context.oscillators.forEach((o) => o.onended?.());

	expect(s.context.oscillators.length).toBeGreaterThan(before);
});

test('a hidden page stops all sound and the music returns when shown', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.sound.play('goal');

	s.setHidden(true);
	s.elapse(1.5);
	const whileHidden = s.context.running.length;
	s.setHidden(false);

	expect(whileHidden).toBe(0);
	expect(s.context.running.length).toBeGreaterThan(0);
});

test('a first input while the page is hidden holds the music until it is shown', () => {
	const s = setup({ hidden: true });
	s.sound.startMusic();
	s.tap();
	const whileHidden = s.context.running.length;

	s.setHidden(false);

	expect(whileHidden).toBe(0);
	expect(s.context.running.length).toBeGreaterThan(0);
});

test('with no Web Audio every call does nothing and nothing throws', () => {
	const s = setup({ noAudio: true });
	s.tap();

	const calls = () => {
		s.sound.play('goal');
		s.sound.startMusic();
		s.sound.stopMusic();
		s.sound.setMusic(false);
		s.sound.setSounds(false);
	};

	expect(calls).not.toThrow();
	expect(s.context.oscillators).toHaveLength(0);
});

test('a throwing context factory is treated as no Web Audio', () => {
	const s = setup({ throws: true });

	const calls = () => {
		s.tap();
		s.sound.play('goal');
		s.sound.startMusic();
		s.sound.setMusic(false);
		s.sound.setMusic(true);
		s.sound.stopMusic();
	};

	expect(calls).not.toThrow();
	expect(s.context.oscillators).toHaveLength(0);
});

test('a key press alone unlocks sound', () => {
	const s = setup();
	s.key();

	s.sound.play('whistle');

	expect(s.context.running.length).toBeGreaterThan(0);
});

test('stopMusic stops a playing tune', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();

	s.sound.stopMusic();
	s.elapse(1.5);

	expect(s.context.running).toHaveLength(0);
});

test('Music off stays off when the page is shown again', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.sound.setMusic(false);

	s.setHidden(true);
	s.elapse(1.5);
	s.setHidden(false);

	expect(s.context.running).toHaveLength(0);
});

test('turning Music back on resumes the tune', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.sound.setMusic(false);
	s.elapse(1.5);

	s.sound.setMusic(true);

	expect(s.context.running.length).toBeGreaterThan(0);
});

test('resumes a suspended context at the first input', () => {
	const s = setup({ suspended: true });

	s.tap();

	expect(s.context.resumes).toBe(1);
});

test('resumes a suspended context when the page is shown again', () => {
	const s = setup();
	s.tap();
	s.setHidden(true);
	s.context.state = 'suspended';

	s.setHidden(false);

	expect(s.context.resumes).toBe(1);
});

test('does not resume a context that is running', () => {
	const s = setup();
	s.tap();
	s.setHidden(true);
	s.setHidden(false);

	expect(s.context.resumes).toBe(0);
});

test('a resume that is refused raises no error', async () => {
	const s = setup({ suspended: true });
	s.context.rejectResume = true;
	const errors: unknown[] = [];
	const catcher = (e: PromiseRejectionEvent) => errors.push(e.reason);
	globalThis.addEventListener('unhandledrejection', catcher);

	s.tap();
	await new Promise((resolve) => setTimeout(resolve, 0));
	globalThis.removeEventListener('unhandledrejection', catcher);

	expect(errors).toHaveLength(0);
});

test('startMusic with a name plays that tune and no other', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic('calm');

	const notes = s.context.oscillators.map((o) => o.hz).filter((hz) => hz > 0);
	expect(notes).toEqual(TUNES.calm.notes.map((n) => n.hz));
});

test('a second startMusic of the same tune leaves one tune playing', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic('calm');
	s.sound.startMusic('calm');

	expect(s.context.running).toHaveLength(TUNES.calm.notes.length + 1);
});

test('music fades in over 2 seconds from silence', () => {
	const s = setup();
	s.tap();
	s.context.currentTime = 10;

	s.sound.startMusic();

	expect(s.context.events).toContainEqual({ kind: 'set', value: 0, time: 10 });
	expect(s.context.ramps).toContainEqual({ value: 1, time: 12 });
});

test('stopMusic fades out over 1.5 seconds and stops the source after the fade', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	const playing = s.context.running.length;
	s.context.currentTime = 5;

	s.sound.stopMusic();
	const during = s.context.running.length;
	s.elapse(1.5);

	expect(s.context.ramps).toContainEqual({ value: 0, time: 6.5 });
	expect(during).toBe(playing);
	expect(s.context.running).toHaveLength(0);
});

test('switching Music off fades out over 1.5 seconds', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.context.currentTime = 5;

	s.sound.setMusic(false);

	expect(s.context.ramps).toContainEqual({ value: 0, time: 6.5 });
});

test('a hidden page fades the music out and a shown page fades it in', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.context.currentTime = 5;

	s.setHidden(true);
	s.elapse(1.5);
	s.setHidden(false);

	expect(s.context.ramps).toContainEqual({ value: 0, time: 6.5 });
	expect(s.context.ramps).toContainEqual({ value: 1, time: 8.5 });
});

test('changing the tune changes the level over 1 second for a file without a restart', async () => {
	const s = setup({ withFiles: true });
	s.tap();
	await new Promise((resolve) => setTimeout(resolve, 0));
	s.sound.startMusic('match');
	s.context.currentTime = 5;
	const starts = s.context.sources.length;

	s.sound.startMusic('calm');

	expect(s.context.ramps).toContainEqual({ value: 0.07, time: 6 });
	expect(s.context.sources).toHaveLength(starts);
});

test('a start during a fade-out fades back in and does not play twice', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	const once = s.context.running.length;
	s.sound.stopMusic();
	s.elapse(0.5);

	s.sound.startMusic();
	s.elapse(5);

	expect(s.context.running).toHaveLength(once);
	expect(s.context.ramps).toContainEqual({ value: 1, time: 2.5 });
});

test.each(['whistle', 'goal'] as const)('%s dips the music to 40% over 0.15 s', (name) => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.context.currentTime = 10;

	s.sound.play(name);

	expect(s.context.ramps).toContainEqual({ value: 0.4, time: 10.15 });
});

test('the music rises back over 0.8 s after the sound ends', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.context.currentTime = 10;
	s.sound.play('whistle');

	s.elapse(30);

	expect(s.context.ramps).toContainEqual({ value: 1, time: 40.8 });
});

test('a second dip during a dip extends it and does not go lower', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.context.currentTime = 10;
	s.sound.play('goal');
	s.elapse(0.2);
	s.context.events.length = 0;

	s.sound.play('goal');
	s.elapse(30);

	expect(s.context.ramps.filter((r) => r.value < 0.4)).toHaveLength(0);
	expect(s.context.ramps.filter((r) => r.value === 1)).toHaveLength(1);
});

test('a sound that is not a big one does not dip the music', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();

	s.sound.play('kick');

	expect(s.context.ramps.some((r) => r.value === 0.4)).toBe(false);
});
