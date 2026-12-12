export type InstallStatus = 'installed' | 'can-prompt' | 'ios-steps' | 'none';

/** What Chrome's `beforeinstallprompt` event carries beyond a plain event. */
interface InstallPromptEvent extends Event {
	prompt: () => Promise<void>;
	userChoice: Promise<unknown>;
}

/** The parts of `window` the install state reads, so a test can hand in a stand-in. */
export interface InstallWindow extends EventTarget {
	matchMedia: (query: string) => { readonly matches: boolean };
	readonly navigator: {
		readonly userAgent: string;
		readonly platform: string;
		readonly maxTouchPoints: number;
		readonly standalone?: boolean | undefined;
	};
}

const IOS_AGENT = /iPhone|iPad|iPod/;
const MIN_IPAD_TOUCH_POINTS = 2;

function isInstalledNow(win: InstallWindow): boolean {
	return win.matchMedia('(display-mode: standalone)').matches || win.navigator.standalone === true;
}

/** An iPad reports itself as a Mac, so a Mac with a touch screen counts as one. */
function isIos(win: InstallWindow): boolean {
	const { userAgent, platform, maxTouchPoints } = win.navigator;
	return (
		IOS_AGENT.test(userAgent) ||
		(platform === 'MacIntel' && maxTouchPoints >= MIN_IPAD_TOUCH_POINTS)
	);
}

/** Whether the game can be installed now, and how. Nothing is stored. */
export class InstallState {
	#installed = $state(false);
	#ios = $state(false);
	#event = $state.raw<InstallPromptEvent>();

	/** What the Guide should offer. */
	get status(): InstallStatus {
		if (this.#installed) return 'installed';
		if (this.#event !== undefined) return 'can-prompt';
		return this.#ios ? 'ios-steps' : 'none';
	}

	/** Starts listening and reads where the game runs. Returns the way to stop. */
	start(win: InstallWindow): () => void {
		this.#installed = isInstalledNow(win);
		this.#ios = isIos(win);
		const onPrompt = (event: Event): void => {
			// Without this Chrome shows its own bar on Android before the player asks.
			event.preventDefault();
			this.#event = event as InstallPromptEvent;
		};
		const onInstalled = (): void => {
			this.#installed = true;
			this.#event = undefined;
		};
		win.addEventListener('beforeinstallprompt', onPrompt);
		win.addEventListener('appinstalled', onInstalled);
		return () => {
			win.removeEventListener('beforeinstallprompt', onPrompt);
			win.removeEventListener('appinstalled', onInstalled);
		};
	}

	/** Asks the browser to install. The event works once, so it is dropped whatever the answer. */
	async promptInstall(): Promise<void> {
		const event = this.#event;
		if (event === undefined) return;
		this.#event = undefined;
		try {
			await event.prompt();
			await event.userChoice;
		} catch {
			// A closed or refused dialog is an answer, not a fault.
		}
	}
}

/** The one state the whole app shares, started from the layout. */
export const installState = new InstallState();

/** Asks the browser to install the game, from a tap. */
export function promptInstall(): Promise<void> {
	return installState.promptInstall();
}
