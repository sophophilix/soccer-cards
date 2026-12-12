/**
 * Keeps the screen on until the returned function is called.
 *
 * The browser drops the lock when the page is hidden, so it is asked for again when the page
 * comes back. A refused request, or a browser with no wake lock, is not an error: nothing is held.
 */
export function holdScreenOn(): () => void {
	if (!('wakeLock' in navigator)) return () => undefined;

	let isHeld = true;
	let sentinel: WakeLockSentinel | undefined;

	function acquire(): void {
		navigator.wakeLock.request('screen').then(
			(lock) => {
				if (!isHeld) {
					void lock.release().catch(() => undefined);
					return;
				}
				sentinel = lock;
			},
			() => undefined
		);
	}

	function onVisibilityChange(): void {
		if (document.visibilityState === 'visible') acquire();
	}

	document.addEventListener('visibilitychange', onVisibilityChange);
	acquire();

	return () => {
		if (!isHeld) return;
		isHeld = false;
		document.removeEventListener('visibilitychange', onVisibilityChange);
		void sentinel?.release().catch(() => undefined);
		sentinel = undefined;
	};
}
