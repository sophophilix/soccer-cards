import { expect, test, vi } from 'vitest';
import { InstallState, type InstallWindow } from './install-state.svelte.ts';

const DESKTOP_AGENT = 'Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0';
const IPHONE_AGENT = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/605.1.15';
const CHROME_IPHONE_AGENT =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/130.0.0.0 Mobile/15E148 Safari/604.1';
const MAC_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15';

interface WindowOptions {
	readonly standalone?: boolean;
	readonly navigatorStandalone?: boolean;
	readonly userAgent?: string;
	readonly platform?: string;
	readonly maxTouchPoints?: number;
}

function aWindow(options: WindowOptions = {}): InstallWindow & EventTarget {
	return Object.assign(new EventTarget(), {
		matchMedia: () => ({ matches: options.standalone ?? false }),
		navigator: {
			userAgent: options.userAgent ?? DESKTOP_AGENT,
			platform: options.platform ?? 'Linux x86_64',
			maxTouchPoints: options.maxTouchPoints ?? 0,
			standalone: options.navigatorStandalone
		}
	});
}

function anInstallEvent(choice: Promise<unknown> = Promise.resolve({ outcome: 'dismissed' })) {
	const event = new Event('beforeinstallprompt', { cancelable: true });
	const prompt = vi.fn(() => Promise.resolve());
	return Object.assign(event, { prompt, userChoice: choice });
}

function started(options: WindowOptions = {}) {
	const win = aWindow(options);
	const state = new InstallState();
	state.start(win);
	return { win, state };
}

test('catches the install event and stops Chrome showing its own bar', () => {
	const { win, state } = started();
	const event = anInstallEvent();

	win.dispatchEvent(event);

	expect(state.status).toBe('can-prompt');
	expect(event.defaultPrevented).toBe(true);
});

test('prompts once and then has nothing to offer', async () => {
	const { win, state } = started();
	const event = anInstallEvent();
	win.dispatchEvent(event);

	await state.promptInstall();
	await state.promptInstall();

	expect(event.prompt).toHaveBeenCalledTimes(1);
	expect(state.status).toBe('none');
});

test('is installed once the app reports it', () => {
	const { win, state } = started();
	win.dispatchEvent(anInstallEvent());

	win.dispatchEvent(new Event('appinstalled'));

	expect(state.status).toBe('installed');
});

const IPHONE = { userAgent: IPHONE_AGENT, platform: 'iPhone', maxTouchPoints: 5 };
const IPAD = { userAgent: MAC_AGENT, platform: 'MacIntel', maxTouchPoints: 5 };

const ENVIRONMENTS: readonly (readonly [string, WindowOptions, string])[] = [
	['running standalone', { standalone: true }, 'installed'],
	['iOS standalone', { ...IPHONE, navigatorStandalone: true }, 'installed'],
	['an iPhone', IPHONE, 'ios-steps'],
	['Chrome on an iPhone', { ...IPHONE, userAgent: CHROME_IPHONE_AGENT }, 'ios-steps'],
	['an iPad posing as a Mac', IPAD, 'ios-steps'],
	['a Mac without touch', { ...IPAD, maxTouchPoints: 0 }, 'none'],
	['a desktop browser that cannot install', {}, 'none']
];

for (const [name, options, status] of ENVIRONMENTS) {
	test(`reads ${name} as ${status}`, () => {
		const { state } = started(options);

		expect(state.status).toBe(status);
	});
}
