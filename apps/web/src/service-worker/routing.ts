/** Which request goes to which cache, and what to drop. Pure, so tests need no worker. */

/** The most entries the run-time cache holds. The oldest go first. */
export const RUNTIME_CACHE_MAX_ENTRIES = 400;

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
const RUNTIME_PATH_PREFIXES = ['players/', 'photos/', 'sounds/', 'commentary/'].map(
	(folder) => `${API_FOLDER}${folder}`
);
// Files the host reads and never serves.
const HOST_ONLY_PATHS = new Set(['/_headers', '/_redirects']);

export interface CacheNames {
	readonly precache: string;
	readonly runtime: string;
}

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

export type RequestRoute = 'pass' | 'navigation' | 'runtime' | 'precached';

/** The two caches of one version. */
export function cacheNames(version: string): CacheNames {
	return { precache: `precache-${version}`, runtime: `runtime-${version}` };
}

/** Every cache name that is not one of this worker's own. */
export function staleCacheNames(existing: readonly string[], current: CacheNames): string[] {
	return existing.filter((name) => name !== current.precache && name !== current.runtime);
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
	if (RUNTIME_PATH_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return 'runtime';
	return 'precached';
}

/** The cached pages to try for a navigation, best first, ending with the 404 page. */
export function navigationKeys(pathname: string): string[] {
	if (pathname === '/') return ['/', NOT_FOUND_PAGE];
	const other = pathname.endsWith('/') ? pathname.slice(0, -1) : `${pathname}/`;
	return [pathname, other, NOT_FOUND_PAGE];
}

/** Whether an answer is worth keeping: only a whole 200 from this site, never an error, redirected or opaque answer. */
export function isKeepable(answer: {
	readonly status: number;
	readonly type: string;
	readonly redirected: boolean;
}): boolean {
	if (answer.redirected) return false;
	return answer.status === 200 && (answer.type === 'basic' || answer.type === 'default');
}

/** The keys to delete so no more than `cap` stay. Keys come oldest first. */
export function oldestToEvict<Key>(keys: readonly Key[], cap: number): Key[] {
	return keys.slice(0, Math.max(0, keys.length - cap));
}

function parseUrl(address: string): URL | undefined {
	return URL.canParse(address) ? new URL(address) : undefined;
}
