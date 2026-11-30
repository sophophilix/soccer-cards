import { expect, test } from 'vitest';
import { createControls } from './controls.ts';

function aSetup() {
	const target = new EventTarget();
	const controls = createControls(target);
	const press = (key: string, repeat = false, modifier: object = {}): Event => {
		const event = Object.assign(new Event('keydown', { cancelable: true }), {
			key,
			repeat,
			...modifier
		});
		target.dispatchEvent(event);
		return event;
	};
	const lift = (key: string): void => {
		target.dispatchEvent(Object.assign(new Event('keyup'), { key }));
	};
	return { target, controls, press, lift };
}

test.each([
	['ArrowUp', 0, -1],
	['ArrowDown', 0, 1],
	['ArrowLeft', -1, 0],
	['ArrowRight', 1, 0],
	['w', 0, -1],
	['A', -1, 0],
	['s', 0, 1],
	['d', 1, 0]
])('the %s key moves towards %d, %d', (key, x, y) => {
	const { controls, press } = aSetup();
	press(key);

	expect(controls.take().input.direction).toEqual({ x, y });
});

test('a diagonal is no faster than a straight run', () => {
	const { controls, press } = aSetup();
	press('ArrowUp');
	press('d');

	const { x, y } = controls.take().input.direction;

	expect(Math.hypot(x, y)).toBeCloseTo(1);
});

test('opposite keys cancel on that axis, and releasing stops the move', () => {
	const { controls, press, lift } = aSetup();
	press('ArrowLeft');
	press('ArrowRight');
	press('ArrowUp');
	const held = controls.take().input.direction;
	lift('ArrowUp');

	expect([held, controls.take().input.direction]).toEqual([
		{ x: 0, y: -1 },
		{ x: 0, y: 0 }
	]);
});

test.each([
	[' ', 'pass'],
	['Enter', 'shoot'],
	['x', 'shoot'],
	['Shift', 'switch'],
	['q', 'switch']
])('the %j key gives %s, once per press', (key, action) => {
	const { controls, press, lift } = aSetup();
	press(key);
	const first = controls.take().input.action;
	press(key, true);
	const held = controls.take().input.action;
	lift(key);
	press(key);

	expect([first, held, controls.take().input.action]).toEqual([action, undefined, action]);
});

test('a key held through a pause does not kick again on resume', () => {
	const { controls, press } = aSetup();
	press('Enter');
	controls.release();
	press('Enter', true);

	expect(controls.take().input.action).toBeUndefined();
});

test.each(['Escape', 'p'])('%s asks to pause, once', (key) => {
	const { controls, press } = aSetup();
	press(key);

	expect([controls.take().pause, controls.take().pause]).toEqual([true, false]);
});

test('losing focus releases every held key', () => {
	const { target, controls, press } = aSetup();
	press('ArrowRight');
	press('w');
	target.dispatchEvent(new Event('blur'));

	expect(controls.take().input.direction).toEqual({ x: 0, y: 0 });
});

test('a control key does not scroll the page and another key is left alone', () => {
	const { press } = aSetup();

	expect([press(' ').defaultPrevented, press('k').defaultPrevented]).toEqual([true, false]);
});

test('the stick moves the player, a key wins, and the edge is capped', () => {
	const { controls, press } = aSetup();
	controls.setStick({ x: 3, y: 4 });
	const stick = controls.take().input.direction;
	press('ArrowLeft');

	expect([stick, controls.take().input.direction]).toEqual([
		{ x: 0.6, y: 0.8 },
		{ x: -1, y: 0 }
	]);
});

test('a button gives its action once and Pause asks to pause', () => {
	const { controls } = aSetup();
	controls.act('shoot');
	controls.requestPause();

	const first = controls.take();

	expect([first.input.action, first.pause, controls.take().input.action]).toEqual([
		'shoot',
		true,
		undefined
	]);
});

test('detach stops listening', () => {
	const { controls, press } = aSetup();
	controls.detach();
	press('ArrowRight');

	expect(controls.take().input.direction).toEqual({ x: 0, y: 0 });
});

test.each([
	['p', { ctrlKey: true }],
	['s', { metaKey: true }],
	['ArrowLeft', { altKey: true }]
])('lets the browser keep %s with a modifier held', (key, modifier) => {
	const { controls, press } = aSetup();

	const event = press(key, false, modifier);

	expect(event.defaultPrevented).toBe(false);
	expect(controls.take()).toEqual({ input: { direction: { x: 0, y: 0 } }, pause: false });
});

test('ignores a keydown that has no key', () => {
	const { controls, target } = aSetup();

	target.dispatchEvent(new Event('keydown', { cancelable: true }));

	expect(controls.take().pause).toBe(false);
});

test('a key-up with no key is ignored and keeps the held keys', () => {
	const { target, controls, press } = aSetup();
	press('ArrowUp');

	expect(() => target.dispatchEvent(new Event('keyup'))).not.toThrow();
	expect(controls.take().input.direction).toEqual({ x: 0, y: -1 });
});
