import { describe, expect, it } from 'vitest';
import {
	cacheNames,
	isKeepable,
	navigationKeys,
	oldestToEvict,
	precachePaths,
	RUNTIME_CACHE_MAX_ENTRIES,
	routeRequest,
	staleCacheNames,
	type RequestFacts
} from './routing.ts';

const ORIGIN = 'https://cards.example';

function aRequest(overrides: Partial<RequestFacts> = {}): RequestFacts {
	return {
		method: 'GET',
		url: `${ORIGIN}/api/v1/players/ada-hegerberg.json`,
		mode: 'cors',
		hasRange: false,
		...overrides
	};
}

describe('routeRequest', () => {
	it('keeps a player file, a photo, a sound and commentary in the run-time cache', () => {
		const paths = [
			'/api/v1/players/ada-hegerberg.json',
			'/api/v1/photos/ada-hegerberg.webp',
			'/api/v1/sounds/kick.mp3',
			'/api/v1/commentary/goal.json'
		];

		const routes = paths.map((path) => routeRequest(aRequest({ url: `${ORIGIN}${path}` }), ORIGIN));

		expect(routes).toEqual(['runtime', 'runtime', 'runtime', 'runtime']);
	});

	it('serves a top-level API file and a built file from the install cache', () => {
		const paths = ['/api/v1/players.json', '/_app/immutable/chunks/a.js', '/favicon.svg'];

		const routes = paths.map((path) => routeRequest(aRequest({ url: `${ORIGIN}${path}` }), ORIGIN));

		expect(routes).toEqual(['precached', 'precached', 'precached']);
	});

	it('treats a page navigation as a navigation', () => {
		const route = routeRequest(aRequest({ url: `${ORIGIN}/packs`, mode: 'navigate' }), ORIGIN);

		expect(route).toBe('navigation');
	});

	it('passes a request to another origin through', () => {
		const url = 'https://other.example/api/v1/photos/ada-hegerberg.webp';

		expect(routeRequest(aRequest({ url }), ORIGIN)).toBe('pass');
	});

	it.each(['POST', 'PUT', 'DELETE', 'HEAD'])('passes a %s request through', (method) => {
		expect(routeRequest(aRequest({ method }), ORIGIN)).toBe('pass');
	});

	it('passes a Range request for a sound through, never a whole cached body', () => {
		const request = aRequest({ url: `${ORIGIN}/api/v1/sounds/crowd.mp3`, hasRange: true });

		expect(routeRequest(request, ORIGIN)).toBe('pass');
	});

	it('passes a request with an address it cannot read through', () => {
		expect(routeRequest(aRequest({ url: 'not a url' }), ORIGIN)).toBe('pass');
	});

	it('does not treat a lookalike folder as a run-time one', () => {
		const url = `${ORIGIN}/api/v1/players-extra/x.json`;

		expect(routeRequest(aRequest({ url }), ORIGIN)).toBe('precached');
	});
});

describe('cacheNames', () => {
	it('gives each version its own two caches', () => {
		const first = cacheNames('v1');
		const second = cacheNames('v2');

		expect(first.precache).not.toBe(first.runtime);
		expect(new Set([first.precache, first.runtime, second.precache, second.runtime]).size).toBe(4);
	});
});

describe('staleCacheNames', () => {
	it('lists every cache this worker did not create, including another site cache', () => {
		const current = cacheNames('v2');
		const old = cacheNames('v1');

		const stale = staleCacheNames(
			[old.precache, old.runtime, current.precache, current.runtime, 'something-else'],
			current
		);

		expect(stale).toEqual([old.precache, old.runtime, 'something-else']);
	});

	it('lists nothing when only its own caches exist', () => {
		const current = cacheNames('v2');

		expect(staleCacheNames([current.runtime, current.precache], current)).toEqual([]);
	});
});

describe('oldestToEvict', () => {
	it('keeps the cap, dropping the oldest first', () => {
		expect(oldestToEvict(['a', 'b', 'c', 'd', 'e'], 3)).toEqual(['a', 'b']);
	});

	it('drops nothing at exactly the cap or below it', () => {
		expect(oldestToEvict(['a', 'b', 'c'], 3)).toEqual([]);
		expect(oldestToEvict([], 3)).toEqual([]);
	});

	it('has a fixed cap above zero for the run-time cache', () => {
		expect(RUNTIME_CACHE_MAX_ENTRIES).toBeGreaterThan(0);
	});
});

describe('precachePaths', () => {
	const built = {
		build: ['/_app/immutable/a.js', '/_app/version.json'],
		files: ['/_headers', '/favicon.svg'],
		prerendered: ['/', '/packs']
	};

	it('holds the build, the static files, the pages, the not-found page and the start-up API files', () => {
		const paths = precachePaths(built);

		expect(paths).toEqual(
			expect.arrayContaining([
				'/_app/immutable/a.js',
				'/favicon.svg',
				'/',
				'/packs',
				'/404',
				'/api/v1/index.json',
				'/api/v1/players.json',
				'/api/v1/clubs.json',
				'/api/v1/credits.json',
				'/api/v1/sounds.json',
				'/api/v1/commentary.json'
			])
		);
	});

	it('leaves out the files the host reads and never serves', () => {
		expect(precachePaths(built)).not.toContain('/_headers');
	});

	it('leaves out the photos, the per-player files and the sounds', () => {
		const paths = precachePaths(built);

		expect(paths.filter((path) => path.startsWith('/api/v1/players/'))).toEqual([]);
		expect(paths.filter((path) => path.startsWith('/api/v1/photos/'))).toEqual([]);
		expect(paths.filter((path) => path.startsWith('/api/v1/sounds/'))).toEqual([]);
	});

	it('lists each path once', () => {
		const paths = precachePaths({ ...built, files: ['/favicon.svg', '/404'] });

		expect(new Set(paths).size).toBe(paths.length);
	});
});

describe('navigationKeys', () => {
	it('tries the page with and without a trailing slash, then the 404 page', () => {
		expect(navigationKeys('/packs')).toEqual(['/packs', '/packs/', '/404']);
		expect(navigationKeys('/cards/')).toEqual(['/cards/', '/cards', '/404']);
	});

	it('tries the home page once', () => {
		expect(navigationKeys('/')).toEqual(['/', '/404']);
	});
});

describe('isKeepable', () => {
	it('keeps a whole answer', () => {
		expect(isKeepable({ status: 200, type: 'basic', redirected: false })).toBe(true);
	});

	it.each([404, 500, 206, 301, 304])('does not keep a %i answer', (status) => {
		expect(isKeepable({ status, type: 'basic', redirected: false })).toBe(false);
	});

	it('does not keep an opaque answer', () => {
		expect(isKeepable({ status: 0, type: 'opaque', redirected: false })).toBe(false);
	});

	it('does not keep a 200 that followed a redirect', () => {
		expect(isKeepable({ status: 200, type: 'basic', redirected: true })).toBe(false);
	});

	it('does not keep a redirect answer', () => {
		expect(isKeepable({ status: 200, type: 'opaqueredirect', redirected: false })).toBe(false);
	});
});
