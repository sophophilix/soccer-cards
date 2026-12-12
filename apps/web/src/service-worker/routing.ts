/** Which request goes to which cache, and what to drop. Pure, so tests need no worker. */

const NOT_FOUND_PAGE = '/404';
const API_FOLDER = '/api/v1/';
// The API files the game loads on start (ADR 0008). The rest come as the game asks.
const START_UP_API_PATHS = [
	'index.json',
	'players.json',
	'clubs.json',
	'credits.json',
	'sounds.json',
	'commentary.json'
].map((name) => `${API_FOLDER}${name}`);
// Files the host reads and never serves.
const HOST_ONLY_PATHS = new Set(['/_headers', '/_redirects']);

export interface RequestFacts {
	readonly method: string;
	readonly url: string;
	readonly mode: string;
	readonly hasRange: boolean;
}

export interface BuiltPaths {
	readonly build: readonly string[];
	readonly files: readonly string[];
	readonly prerendered: readonly string[];
}

export type RequestRoute = 'pass' | 'navigation' | 'precached';

/** The name of the install cache of one version. */
export function precacheName(version: string): string {
	return `precache-${version}`;
}

/** Every cache name that is not this worker's own. */
export function staleCacheNames(existing: readonly string[], current: string): string[] {
	return existing.filter((name) => name !== current);
}

/** The paths to keep at install: the app, the pages, the 404 page and the start-up API files. */
export function precachePaths({ build, files, prerendered }: BuiltPaths): string[] {
	const all = [...build, ...files, ...prerendered, NOT_FOUND_PAGE, ...START_UP_API_PATHS];
	return [...new Set(all)].filter((path) => !HOST_ONLY_PATHS.has(path));
}

/** Decides what the worker does with a request. */
export function routeRequest(request: RequestFacts, origin: string): RequestRoute {
	if (request.method !== 'GET') return 'pass';
	const url = parseUrl(request.url);
	if (url?.origin !== origin) return 'pass';
	// A cached whole body must never answer a request for part of a file.
	if (request.hasRange) return 'pass';
	if (request.mode === 'navigate') return 'navigation';
	return 'precached';
}

/** The cached pages to try for a navigation, best first, ending with the 404 page. */
export function navigationKeys(pathname: string): string[] {
	if (pathname === '/') return ['/', NOT_FOUND_PAGE];
	const other = pathname.endsWith('/') ? pathname.slice(0, -1) : `${pathname}/`;
	return [pathname, other, NOT_FOUND_PAGE];
}

function parseUrl(address: string): URL | undefined {
	return URL.canParse(address) ? new URL(address) : undefined;
}
