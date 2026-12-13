/** Which way a screen slides when the player changes tab. */
export type SlideDirection = 'forward' | 'back' | 'none';

// Same order as the tabs in TabBar.svelte. The start page shows Packs.
const TAB_PATHS = ['/packs', '/match', '/games', '/cards', '/guide'] as const;

function tabIndexOf(path: string): number {
	const trimmed = path.length > 1 ? path.replace(/\/$/, '') : path;
	if (trimmed === '/') return 0;
	return TAB_PATHS.findIndex((tab) => trimmed === tab || trimmed.startsWith(`${tab}/`));
}

/** Slides forward to a tab on the right, back to one on the left, and not at all otherwise. */
export function slideDirection(fromPath: string, toPath: string): SlideDirection {
	const from = tabIndexOf(fromPath);
	const to = tabIndexOf(toPath);
	if (from < 0 || to < 0 || from === to) return 'none';
	return to > from ? 'forward' : 'back';
}
