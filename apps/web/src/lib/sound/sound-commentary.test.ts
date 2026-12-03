import { describe, expect, test } from 'vitest';
import { DUCK_LEVEL } from './fades.ts';
import { settle, setup } from './sound-fakes.ts';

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

	test('a whistle mid-clip does not raise the music before the clip ends', async () => {
		const s = await ready();
		s.sound.startMusic();
		s.sound.say('lead-a');
		s.sound.play('whistle');

		s.elapse(1);
		const during = s.context.ramps.length;
		s.elapse(3);

		expect([during, s.context.ramps.map((r) => r.value)]).toEqual([2, [1, DUCK_LEVEL, 1]]);
	});

	test('the music stays down when speech ends inside a whistle dip', async () => {
		const s = await ready();
		s.sound.startMusic();
		s.sound.play('whistle');
		s.sound.say('lead-a');

		s.sound.hush();
		const during = s.context.ramps.length;
		s.elapse(1);

		expect([during, s.context.ramps.map((r) => r.value)]).toEqual([2, [1, DUCK_LEVEL, 1]]);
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

	test('a page that is hidden stops a clip at once and drops the second line', async () => {
		const s = await ready();
		s.sound.say('lead-a', 'second-a');

		s.setHidden(true);
		s.elapse(10);

		expect([s.heard(), s.cut()]).toEqual([['lead-a'], ['lead-a']]);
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
