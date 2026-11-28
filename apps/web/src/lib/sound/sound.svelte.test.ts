import { expect, test } from 'vitest';
import { createSoundSettings } from './settings.svelte.ts';
import { createSound } from './sound.svelte.ts';
import type { ContextLike, OscillatorLike } from './sound.svelte.ts';

class FakeOscillator implements OscillatorLike {
	type: OscillatorType = 'sine';
	frequency = { setValueAtTime: () => undefined };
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

class FakeStorage {
	readonly items = new Map<string, string>();
	getItem = (key: string): string | null => this.items.get(key) ?? null;
	setItem = (key: string, value: string): void => {
		this.items.set(key, value);
	};
}

function setup(options: { noAudio?: boolean; hidden?: boolean } = {}) {
	const context = new FakeContext();
	const input = new EventTarget();
	const page = { hidden: options.hidden ?? false, events: new EventTarget() };
	const settings = createSoundSettings(() => new FakeStorage());
	let contexts = 0;
	const sound = createSound({
		settings,
		createContext: () => {
			contexts += 1;
			return options.noAudio === true ? undefined : context;
		},
		input,
		page: { isHidden: () => page.hidden, events: page.events }
	});
	sound.listen();
	return {
		context,
		input,
		page,
		sound,
		contexts: () => contexts,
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

test('a pointer press unlocks sound and makes the context once', () => {
	const s = setup();
	s.tap();
	s.tap();

	s.sound.play('whistle');

	expect(s.context.running.length).toBeGreaterThan(0);
	expect(s.contexts()).toBe(1);
});

test('a key press unlocks sound too', () => {
	const s = setup();
	s.input.dispatchEvent(new Event('keydown'));

	s.sound.play('kick');

	expect(s.context.running.length).toBeGreaterThan(0);
});

test('music asked for before the first input starts at the input', () => {
	const s = setup();
	s.sound.startMusic();

	s.tap();

	expect(s.context.running.length).toBeGreaterThan(0);
});

test('plays no sound while Sounds is off', () => {
	const s = setup();
	s.tap();
	s.sound.setSounds(false);

	s.sound.play('goal');

	expect(s.context.running).toHaveLength(0);
});

test('a sound asked for while Sounds is off does not play late', () => {
	const s = setup();
	s.tap();
	s.sound.setSounds(false);
	s.sound.play('goal');

	s.sound.setSounds(true);

	expect(s.context.running).toHaveLength(0);
});

test('plays no music while Music is off', () => {
	const s = setup();
	s.tap();
	s.sound.setMusic(false);

	s.sound.startMusic();

	expect(s.context.running).toHaveLength(0);
});

test('turning Music off stops the music at once', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();

	s.sound.setMusic(false);

	expect(s.context.running).toHaveLength(0);
});

test('turning Music back on brings the wanted music back', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.sound.setMusic(false);

	s.sound.setMusic(true);

	expect(s.context.running.length).toBeGreaterThan(0);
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

test('stopMusic stops the tune and it stays stopped when the page is shown', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.sound.stopMusic();
	s.setHidden(true);
	s.setHidden(false);

	expect(s.context.running).toHaveLength(0);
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
	const whileHidden = s.context.running.length;
	s.setHidden(false);

	expect(whileHidden).toBe(0);
	expect(s.context.running.length).toBeGreaterThan(0);
});

test('a hidden page plays no sound asked for', () => {
	const s = setup();
	s.tap();
	s.setHidden(true);

	s.sound.play('goal');

	expect(s.context.running).toHaveLength(0);
});

test('music stays off after the page is shown if Music is off', () => {
	const s = setup();
	s.tap();
	s.sound.startMusic();
	s.sound.setMusic(false);

	s.setHidden(true);
	s.setHidden(false);

	expect(s.context.running).toHaveLength(0);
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

test('a context that throws is treated as no Web Audio', () => {
	const input = new EventTarget();
	const sound = createSound({
		settings: createSoundSettings(() => undefined),
		createContext: () => {
			throw new Error('blocked');
		},
		input,
		page: { isHidden: () => false, events: new EventTarget() }
	});
	sound.listen();
	input.dispatchEvent(new Event('pointerdown'));

	expect(() => {
		sound.play('goal');
		sound.startMusic();
	}).not.toThrow();
});
