import { describe, expect, it } from 'vitest';
import {
	navigationKeys,
	precacheName,
	precachePaths,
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
});

describe('staleCacheNames', () => {
	it('lists every cache this worker did not create, including another site cache', () => {
		const current = precacheName('v2');
		const old = precacheName('v1');

		expect(staleCacheNames([old, current, 'something-else'], current)).toEqual([
			old,
			'something-else'
		]);
	});

	it('lists nothing when only its own cache exists', () => {
		const current = precacheName('v2');

		expect(staleCacheNames([current], current)).toEqual([]);
	});

	it('names each version differently', () => {
		expect(precacheName('v1')).not.toBe(precacheName('v2'));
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
