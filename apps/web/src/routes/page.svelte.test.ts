import { beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { InstallStatus } from '../lib/install/install-state.svelte.ts';
import HomePage from './+page.svelte';

const fake = vi.hoisted((): { status: InstallStatus } => ({ status: 'none' }));

vi.mock('../lib/install/install-state.svelte.ts', () => ({
	installState: {
		get status(): InstallStatus {
			return fake.status;
		}
	}
}));

function withStatus(status: InstallStatus): void {
	fake.status = status;
}

beforeEach(() => {
	withStatus('none');
});

test('the start page shows the Packs view as its heading', async () => {
	const screen = await render(HomePage);

	await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Packs');
});

test.each(['can-prompt', 'ios-steps'] as const)(
	'points to the install steps when the state is %s',
	async (status) => {
		withStatus(status);
		const screen = await render(HomePage);

		await expect.element(screen.getByText(/Play it like an app:/)).toBeVisible();
		await expect
			.element(screen.getByRole('link', { name: 'add Soccer Cards to your home screen' }))
			.toHaveAttribute('href', expect.stringMatching(/\/guide#install$/));
	}
);

test.each(['installed', 'none'] as const)(
	'shows no install line when the state is %s',
	async (status) => {
		withStatus(status);
		const screen = await render(HomePage);

		await expect.element(screen.getByText(/Play it like an app:/)).not.toBeInTheDocument();
	}
);
