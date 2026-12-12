import { expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import InstallSection from './InstallSection.svelte';

test('offers a button that asks to install', async () => {
	const onprompt = vi.fn();
	const screen = await render(InstallSection, { status: 'can-prompt', onprompt });

	await expect.element(screen.getByRole('heading', { name: 'Play it like an app' })).toBeVisible();
	await expect.element(screen.getByText(/works with no internet/)).toBeVisible();
	await screen.getByRole('button', { name: 'Add to home screen' }).click();

	expect(onprompt).toHaveBeenCalledTimes(1);
});

test('gives the steps on an iPhone and no button', async () => {
	const screen = await render(InstallSection, { status: 'ios-steps', onprompt: vi.fn() });

	await expect.element(screen.getByRole('heading', { name: 'Play it like an app' })).toBeVisible();
	await expect.element(screen.getByRole('listitem').first()).toHaveTextContent(/Share/);
	await expect.element(screen.getByText(/Add to Home Screen/)).toBeVisible();
	await expect.element(screen.getByText(/don't move/)).toBeVisible();
	expect(screen.getByRole('button').elements()).toHaveLength(0);
});

for (const status of ['installed', 'none'] as const) {
	test(`shows nothing when the state is ${status}`, async () => {
		const screen = await render(InstallSection, { status, onprompt: vi.fn() });

		expect(screen.getByRole('heading').elements()).toHaveLength(0);
		expect(screen.getByRole('button').elements()).toHaveLength(0);
	});
}
