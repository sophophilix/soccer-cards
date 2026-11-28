import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import SoundToggle from './SoundToggle.svelte';
import { createSoundSettings } from './settings.svelte.ts';
import { createSound } from './sound.svelte.ts';

/** A sound module with nothing to play and nowhere to save, so each test starts clean. */
function aSound() {
	return createSound({
		settings: createSoundSettings(() => undefined),
		createContext: () => undefined,
		input: new EventTarget(),
		page: { isHidden: () => false, events: new EventTarget() }
	});
}

test('the button says Sound on while either switch is on', async () => {
	const screen = await render(SoundToggle, { sound: aSound() });

	await expect.element(screen.getByRole('button', { name: 'Sound on' })).toBeVisible();
});

test('the button says Sound off when both switches are off', async () => {
	const sound = aSound();
	sound.setMusic(false);
	sound.setSounds(false);
	const screen = await render(SoundToggle, { sound });

	await expect.element(screen.getByRole('button', { name: 'Sound off' })).toBeVisible();
});

test('the label follows when one switch comes back on', async () => {
	const sound = aSound();
	sound.setMusic(false);
	sound.setSounds(false);
	const screen = await render(SoundToggle, { sound });
	await screen.getByRole('button', { name: 'Sound off' }).click();

	await screen.getByRole('switch', { name: 'Music' }).click();

	await expect.element(screen.getByRole('button', { name: 'Sound on' })).toBeVisible();
});

test('the switches stay hidden until the button is pressed', async () => {
	const screen = await render(SoundToggle, { sound: aSound() });

	await expect.element(screen.getByRole('switch', { name: 'Music' })).not.toBeInTheDocument();
});

test('the keyboard opens the switches and turns Music off', async () => {
	const sound = aSound();
	const screen = await render(SoundToggle, { sound });
	screen.getByRole('button', { name: 'Sound on' }).element().focus();

	await userEvent.keyboard('{Enter}');
	await userEvent.keyboard('{Tab}');
	await userEvent.keyboard(' ');

	await expect.element(screen.getByRole('switch', { name: 'Music' })).not.toBeChecked();
	expect(sound.music).toBe(false);
});

test('the keyboard turns Sounds off', async () => {
	const sound = aSound();
	const screen = await render(SoundToggle, { sound });
	screen.getByRole('button', { name: 'Sound on' }).element().focus();

	await userEvent.keyboard('{Enter}');
	await userEvent.keyboard('{Tab}{Tab}');
	await userEvent.keyboard(' ');

	await expect.element(screen.getByRole('switch', { name: 'Sounds' })).not.toBeChecked();
	expect(sound.sounds).toBe(false);
});

test('the open button says it is expanded, and Escape closes it', async () => {
	const screen = await render(SoundToggle, { sound: aSound() });
	const button = screen.getByRole('button', { name: 'Sound on' });

	await button.click();
	await expect.element(button).toHaveAttribute('aria-expanded', 'true');
	await userEvent.keyboard('{Escape}');

	await expect.element(button).toHaveAttribute('aria-expanded', 'false');
	await expect.element(screen.getByRole('switch', { name: 'Music' })).not.toBeInTheDocument();
});

test('Escape from a switch returns focus to the button', async () => {
	const screen = await render(SoundToggle, { sound: aSound() });
	const button = screen.getByRole('button', { name: 'Sound on' });
	button.element().focus();
	await userEvent.keyboard('{Enter}');
	await userEvent.keyboard('{Tab}');

	await userEvent.keyboard('{Escape}');

	await expect.element(button).toHaveFocus();
});

test('every control has an accessible name and the switches reflect the sound', async () => {
	const sound = aSound();
	sound.setSounds(false);
	const screen = await render(SoundToggle, { sound });
	await screen.getByRole('button', { name: 'Sound on' }).click();

	await expect.element(screen.getByRole('switch', { name: 'Music' })).toBeChecked();
	await expect.element(screen.getByRole('switch', { name: 'Sounds' })).not.toBeChecked();
});

test('aria-controls names the switches only while they are open', async () => {
	const screen = await render(SoundToggle, { sound: aSound() });
	const button = screen.getByRole('button', { name: 'Sound on' });
	await expect.element(button).not.toHaveAttribute('aria-controls');

	await button.click();
	const id = button.element().getAttribute('aria-controls') ?? '';

	expect(id).not.toBe('');
	expect(document.getElementById(id)).not.toBeNull();
	await button.click();
	await expect.element(button).not.toHaveAttribute('aria-controls');
});

test('two toggles name different switches', async () => {
	await render(SoundToggle, { sound: aSound() });
	await render(SoundToggle, { sound: aSound() });
	const buttons = [...document.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')];
	for (const button of buttons) button.click();

	await expect.poll(() => document.querySelectorAll('[role="switch"]').length).toBe(4);
	const ids = buttons.map((button) => button.getAttribute('aria-controls'));

	expect(new Set(ids).size).toBe(2);
});
