import { expect, test, vi } from 'vitest';
import { InstallState, type InstallWindow } from './install-state.svelte.ts';

const DESKTOP_AGENT = 'Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0';
const IPHONE_AGENT = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/605.1.15';
const MAC_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15';

interface WindowOptions {
	readonly standalone?: boolean;
	readonly navigatorStandalone?: boolean;
	readonly userAgent?: string;
	readonly platform?: string;
	readonly maxTouchPoints?: number;
}

function aWindow(options: WindowOptions = {}): InstallWindow & EventTarget {
	const target = new EventTarget();
	return Object.assign(target, {
		matchMedia: () => ({ matches: options.standalone ?? false }),
		navigator: {
			userAgent: options.userAgent ?? DESKTOP_AGENT,
			platform: options.platform ?? 'Linux x86_64',
			maxTouchPoints: options.maxTouchPoints ?? 0,
			standalone: options.navigatorStandalone
		}
	}) as InstallWindow & EventTarget;
}

function anInstallEvent(choice: Promise<unknown> = Promise.resolve({ outcome: 'dismissed' })) {
	const event = new Event('beforeinstallprompt', { cancelable: true });
	const prompt = vi.fn(() => Promise.resolve());
	return Object.assign(event, { prompt, userChoice: choice });
}

test('catches the install event and stops Chrome showing its own bar', () => {
	const win = aWindow();
	const state = new InstallState();
	state.start(win);
	const event = anInstallEvent();

	win.dispatchEvent(event);

	expect(state.status).toBe('can-prompt');
	expect(event.defaultPrevented).toBe(true);
});

test('prompts once and then has nothing to offer', async () => {
	const win = aWindow();
	const state = new InstallState();
	state.start(win);
	const event = anInstallEvent();
	win.dispatchEvent(event);

	await state.promptInstall();
	await state.promptInstall();

	expect(event.prompt).toHaveBeenCalledTimes(1);
	expect(state.status).toBe('none');
});

test('drops the event even when the dialog fails', async () => {
	const win = aWindow();
	const state = new InstallState();
	state.start(win);
	win.dispatchEvent(anInstallEvent(Promise.reject(new Error('closed'))));

	await state.promptInstall();

	expect(state.status).toBe('none');
});

test('is installed once the app reports it', () => {
	const win = aWindow();
	const state = new InstallState();
	state.start(win);
	win.dispatchEvent(anInstallEvent());

	win.dispatchEvent(new Event('appinstalled'));

	expect(state.status).toBe('installed');
});

test('is installed when it runs standalone', () => {
	const state = new InstallState();
	state.start(aWindow({ standalone: true }));

	expect(state.status).toBe('installed');
});

test('is installed when iOS says it runs standalone', () => {
	const state = new InstallState();
	state.start(aWindow({ userAgent: IPHONE_AGENT, navigatorStandalone: true }));

	expect(state.status).toBe('installed');
});

test('shows the steps on an iPhone', () => {
	const state = new InstallState();
	state.start(aWindow({ userAgent: IPHONE_AGENT, platform: 'iPhone', maxTouchPoints: 5 }));

	expect(state.status).toBe('ios-steps');
});

test('treats an iPad that calls itself a Mac as iOS', () => {
	const state = new InstallState();
	state.start(aWindow({ userAgent: MAC_AGENT, platform: 'MacIntel', maxTouchPoints: 5 }));

	expect(state.status).toBe('ios-steps');
});

test('offers nothing on a Mac without touch', () => {
	const state = new InstallState();
	state.start(aWindow({ userAgent: MAC_AGENT, platform: 'MacIntel' }));

	expect(state.status).toBe('none');
});

test('offers nothing on a desktop browser that cannot install', () => {
	const state = new InstallState();
	state.start(aWindow());

	expect(state.status).toBe('none');
});

test('stops listening when stopped', () => {
	const win = aWindow();
	const state = new InstallState();
	const stop = state.start(win);
	stop();

	win.dispatchEvent(anInstallEvent());

	expect(state.status).toBe('none');
});
