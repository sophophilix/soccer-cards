import { describe, expect, test } from 'vitest';
import { DUCK_LEVEL } from './fades.ts';
import { settle, setup } from './sound-fakes.ts';
import { TUNES } from './tones.ts';

test('plays nothing and makes no audio context before the first input', () => {
	const s = setup();

	s.sound.play('whistle');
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
	s.sound.play('whistle');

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
	s.sound.play('whistle');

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
	s.sound.play('whistle');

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
		s.sound.play('whistle');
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
		s.sound.play('whistle');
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

describe('commentary', () => {
	async function ready(options: { missingClip?: string } = {}) {
		const s = setup({ commentary: true, ...options });
		s.tap();
		await settle();
		return s;
	}

	test('plays the lead clip, then the second clip when the lead ends', async () => {
		const s = await ready();

		s.sound.say('lead-a', 'second-a');
		const first = s.heard();
		s.elapse(3);

		expect([first, s.heard()]).toEqual([['lead-a'], ['lead-a', 'second-a']]);
	});

	test('plays only the lead when there is no second line', async () => {
		const s = await ready();

		s.sound.say('lead-a');
		s.elapse(10);

		expect(s.heard()).toEqual(['lead-a']);
	});

	test('a cut in stops what is said, drops the waiting lines and starts at once', async () => {
		const s = await ready();
		s.sound.say('lead-a', 'second-a');
		s.sound.say('lead-b', 'second-b');

		s.sound.say('goal-call', undefined, { cutIn: true });
		s.elapse(10);

		expect([s.heard(), s.cut()]).toEqual([['lead-a', 'goal-call'], ['lead-a']]);
	});

	test('two goal calls one after the other: the first stops, the second plays', async () => {
		const s = await ready();

		s.sound.say('goal-call', undefined, { cutIn: true });
		s.sound.say('lead-b', undefined, { cutIn: true });

		expect([s.heard(), s.cut()]).toEqual([['goal-call', 'lead-b'], ['goal-call']]);
	});

	test('a call without a cut in waits for the clip, and a newer call replaces it', async () => {
		const s = await ready();
		s.sound.say('lead-a');
		s.sound.say('lead-b', 'second-b');
		s.sound.say('goal-call');
		const during = s.heard();

		s.elapse(3);
		s.elapse(3);

		expect([during, s.heard(), s.cut()]).toEqual([['lead-a'], ['lead-a', 'goal-call'], []]);
	});

	test('a second line that has not started is dropped when a new call comes', async () => {
		const s = await ready();
		s.sound.say('lead-a', 'second-a');

		s.sound.say('lead-b');
		s.elapse(3);
		s.elapse(3);

		expect(s.heard()).toEqual(['lead-a', 'lead-b']);
	});

	test('hush stops what is said and drops what waits', async () => {
		const s = await ready();
		s.sound.say('lead-a', 'second-a');
		s.sound.say('lead-b');

		s.sound.hush();
		s.elapse(10);

		expect([s.heard(), s.cut()]).toEqual([['lead-a'], ['lead-a']]);
	});

	test('the music dips while a commentator speaks and comes back after the last clip', async () => {
		const s = await ready();
		s.sound.startMusic();
		const before = s.context.ramps.map((r) => r.value);

		s.sound.say('lead-a', 'second-a');
		s.elapse(3);
		const between = s.context.ramps.map((r) => r.value);
		s.elapse(3);

		expect([before, between, s.context.ramps.map((r) => r.value)]).toEqual([
			[1],
			[1, DUCK_LEVEL],
			[1, DUCK_LEVEL, 1]
		]);
	});

	test('the music comes back up when hush ends the speech', async () => {
		const s = await ready();
		s.sound.startMusic();
		s.sound.say('lead-a');

		s.sound.hush();

		expect(s.context.ramps.map((r) => r.value)).toEqual([1, DUCK_LEVEL, 1]);
	});

	test('says nothing while Sounds is off', async () => {
		const s = await ready();
		s.sound.setSounds(false);

		s.sound.say('lead-a', 'second-a');
		s.sound.setSounds(true);
		s.elapse(10);

		expect(s.heard()).toEqual([]);
	});

	test('switching Sounds off stops a clip at once and drops the second line', async () => {
		const s = await ready();
		s.sound.say('lead-a', 'second-a');

		s.sound.setSounds(false);
		s.elapse(10);

		expect([s.heard(), s.cut()]).toEqual([['lead-a'], ['lead-a']]);
	});

	test('a page that is hidden stops a clip at once', async () => {
		const s = await ready();
		s.sound.say('lead-a', 'second-a');

		s.setHidden(true);
		s.elapse(10);

		expect([s.heard(), s.cut()]).toEqual([['lead-a'], ['lead-a']]);
	});

	test('says nothing while the page is hidden', async () => {
		const s = await ready();
		s.setHidden(true);

		s.sound.say('lead-a');

		expect(s.heard()).toEqual([]);
	});

	test('says nothing before the first input, and nothing waits for it', async () => {
		const s = setup({ commentary: true });
		s.sound.say('lead-a', 'second-a');
		s.tap();
		await settle();
		s.elapse(10);

		expect(s.heard()).toEqual([]);
	});

	test('says nothing and keeps nothing waiting before the list has loaded', async () => {
		const s = setup({ commentary: true });
		s.tap();

		s.sound.say('lead-a');
		await settle();
		s.elapse(10);

		expect(s.heard()).toEqual([]);
	});

	test('a clip that did not load is skipped, and the second line still plays', async () => {
		const s = await ready({ missingClip: 'lead-a' });

		s.sound.say('lead-a', 'second-a');

		expect(s.heard()).toEqual(['second-a']);
	});

	test('an unknown line id is skipped', async () => {
		const s = await ready();

		s.sound.say('no-such-line', 'second-a');

		expect(s.heard()).toEqual(['second-a']);
	});
});
