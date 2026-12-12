/// <reference types="@sveltejs/kit" />
import { version } from '$app/env';
import { assets, immutable, prerendered } from '$app/manifest';
import { self } from '$app/service-worker';
import {
	cacheNames,
	isKeepable,
	navigationKeys,
	oldestToEvict,
	precachePaths,
	RUNTIME_CACHE_MAX_ENTRIES,
	routeRequest,
	staleCacheNames
} from './routing.ts';

const names = cacheNames(version);

/** The site path of a manifest path, which is relative to where the worker is served from. */
function inScope(path: string): string {
	return new URL(path, self.registration.scope).pathname;
}

/** Fills the install cache. One failed file fails the install, so the old worker keeps serving. */
async function precache(): Promise<void> {
	const paths = precachePaths({
		build: immutable.map((entry) => inScope(entry.path)),
		files: assets.map((entry) => inScope(entry.path)),
		prerendered: prerendered.map((entry) => inScope(entry.path))
	});
	const cache = await caches.open(names.precache);
	// `reload` skips the browser's own cache, so the copy is the deployed one.
	await cache.addAll(paths.map((path) => new Request(path, { cache: 'reload' })));
}

/** Deletes every cache this worker did not create. */
async function deleteStaleCaches(): Promise<void> {
	const stale = staleCacheNames(await caches.keys(), names);
	await Promise.all(stale.map((name) => caches.delete(name)));
}

/** Keeps a copy of a response. A full or failing store never stops the response reaching the page. */
async function keepRuntimeCopy(request: Request, response: Response): Promise<void> {
	try {
		const cache = await caches.open(names.runtime);
		await cache.put(request, response);
		const evict = oldestToEvict(await cache.keys(), RUNTIME_CACHE_MAX_ENTRIES);
		await Promise.all(evict.map((key) => cache.delete(key)));
	} catch {
		// Storage is full or gone: play on without a copy.
	}
}

async function fromRuntimeCache(event: FetchEvent): Promise<Response> {
	const { request } = event;
	const cached = await caches.match(request, { cacheName: names.runtime });
	if (cached !== undefined) return cached;
	const response = await fetch(request);
	// Only a whole answer is kept, never a partial one or an error.
	if (isKeepable(response)) event.waitUntil(keepRuntimeCopy(request, response.clone()));
	return response;
}

async function fromPrecache(request: Request): Promise<Response> {
	const cached = await caches.match(request, { cacheName: names.precache });
	return cached ?? fetch(request);
}

async function fromNavigation(request: Request): Promise<Response> {
	try {
		return await fetch(request);
	} catch (error) {
		const cache = await caches.open(names.precache);
		for (const key of navigationKeys(new URL(request.url).pathname)) {
			const page = await cache.match(key);
			if (page !== undefined) return page;
		}
		throw error;
	}
}

self.addEventListener('install', (event) => {
	// No skipWaiting: a new version waits until no page of the old one is open.
	event.waitUntil(precache());
});

self.addEventListener('activate', (event) => {
	// No clients.claim: a page already open keeps the worker it started with.
	event.waitUntil(deleteStaleCaches());
});

self.addEventListener('fetch', (event) => {
	const { request } = event;
	const route = routeRequest(
		{
			method: request.method,
			url: request.url,
			mode: request.mode,
			hasRange: request.headers.has('range')
		},
		self.location.origin
	);
	if (route === 'pass') return;
	if (route === 'runtime') event.respondWith(fromRuntimeCache(event));
	else if (route === 'navigation') event.respondWith(fromNavigation(request));
	else event.respondWith(fromPrecache(request));
});
