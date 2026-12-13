/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import workerSource from './index.ts?raw';

describe('the worker', () => {
	it('never calls skipWaiting, so a new version waits until no page of the old one is open', () => {
		expect(workerSource).not.toMatch(/skipWaiting\s*\(/u);
	});

	it('never calls clients.claim, so an open page keeps the worker it started with', () => {
		expect(workerSource).not.toMatch(/clients\s*\.\s*claim\s*\(/u);
	});
});
