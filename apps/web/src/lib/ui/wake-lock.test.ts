import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { holdScreenOn } from './wake-lock.ts';

interface FakeSentinel {
	released: boolean;
	release: () => Promise<void>;
}

let sentinels: FakeSentinel[];
let request: ReturnType<typeof vi.fn>;
let visibility: DocumentVisibilityState;
let fakeDocument: EventTarget & { visibilityState: DocumentVisibilityState };

function aSentinel(): FakeSentinel {
	const sentinel: FakeSentinel = {
		released: false,
		release: () => {
			sentinel.released = true;
			return Promise.resolve();
		}
	};
	sentinels.push(sentinel);
	return sentinel;
}

function changeVisibility(next: DocumentVisibilityState): void {
	visibility = next;
	fakeDocument.dispatchEvent(new Event('visibilitychange'));
}

const settle = (): Promise<void> => new Promise((done) => setTimeout(done, 0));

beforeEach(() => {
	sentinels = [];
	visibility = 'visible';
	request = vi.fn(() => Promise.resolve(aSentinel()));
	vi.stubGlobal('navigator', { wakeLock: { request } });
	fakeDocument = Object.defineProperty(new EventTarget(), 'visibilityState', {
		get: (): DocumentVisibilityState => visibility
	}) as typeof fakeDocument;
	vi.stubGlobal('document', fakeDocument);
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

test('asks again when the page becomes visible while held', async () => {
	const release = holdScreenOn();
	await settle();
	changeVisibility('hidden');
	sentinels.forEach((each) => (each.released = true));
	changeVisibility('visible');
	await settle();

	expect(request).toHaveBeenCalledTimes(2);
	release();
});

test('asks once for the screen lock, not again while held or pending', async () => {
	const release = holdScreenOn();
	changeVisibility('visible');
	await settle();
	changeVisibility('visible');
	await settle();

	expect(request).toHaveBeenCalledTimes(1);
	expect(request).toHaveBeenCalledWith('screen');
	release();
});

test('lets the lock go and stops listening on release', async () => {
	const release = holdScreenOn();
	await settle();

	release();
	changeVisibility('visible');
	await settle();

	expect(sentinels[0]?.released).toBe(true);
	expect(request).toHaveBeenCalledTimes(1);
	expect(release).not.toThrow();
});

test('lets go of a lock that arrives after release', async () => {
	const release = holdScreenOn();
	release();
	await settle();

	expect(sentinels[0]?.released).toBe(true);
});

test('does not throw when the request is refused', async () => {
	request.mockRejectedValue(new DOMException('low battery', 'NotAllowedError'));

	const release = holdScreenOn();
	await settle();

	expect(release).not.toThrow();
});

test('does nothing when the browser has no wake lock', () => {
	vi.stubGlobal('navigator', {});

	const release = holdScreenOn();

	expect(release).not.toThrow();
	expect(request).not.toHaveBeenCalled();
});
