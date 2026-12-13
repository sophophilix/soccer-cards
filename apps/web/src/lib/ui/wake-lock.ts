/** Keeps the screen on until released, asking again when the page returns. A refusal holds nothing. */
export function holdScreenOn(): () => void {
	if (!('wakeLock' in navigator)) return () => undefined;

	let isHeld = true;
	let sentinel: WakeLockSentinel | undefined;
	let isRequesting = false;

	function acquire(): void {
		// One lock at a time: a second one would be lost track of and never let go.
		if (isRequesting || (sentinel !== undefined && !sentinel.released)) return;
		isRequesting = true;
		navigator.wakeLock.request('screen').then(
			(lock) => {
				isRequesting = false;
				if (!isHeld) {
					void lock.release().catch(() => undefined);
					return;
				}
				sentinel = lock;
			},
			() => {
				isRequesting = false;
			}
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
