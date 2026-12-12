/// <reference types="@sveltejs/kit" />
import { version } from '$app/env';
import { assets, immutable, prerendered } from '$app/manifest';
import { self } from '$app/service-worker';
import {
	navigationKeys,
	precacheName,
	precachePaths,
	routeRequest,
	staleCacheNames
} from './routing.ts';

const cacheName = precacheName(version);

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
	const cache = await caches.open(cacheName);
	// `reload` skips the browser's own cache, so the copy is the deployed one.
	await cache.addAll(paths.map((path) => new Request(path, { cache: 'reload' })));
}

/** Deletes every cache this worker did not create. */
async function deleteStaleCaches(): Promise<void> {
	const stale = staleCacheNames(await caches.keys(), cacheName);
	await Promise.all(stale.map((name) => caches.delete(name)));
}

async function fromPrecache(request: Request): Promise<Response> {
	const cached = await caches.match(request, { cacheName: cacheName });
	return cached ?? fetch(request);
}

async function fromNavigation(request: Request): Promise<Response> {
	try {
		return await fetch(request);
	} catch (error) {
		const cache = await caches.open(cacheName);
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
	if (route === 'navigation') event.respondWith(fromNavigation(request));
	else event.respondWith(fromPrecache(request));
});
