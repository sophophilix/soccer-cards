import sounds from '../../../../../data/api/v1/sounds.json';

/** What the guide shows about one published sound. */
export interface SoundCredit {
	readonly role: string;
	readonly author: string;
	readonly licenseCode: string;
	readonly sourceUri: string;
	readonly changes?: string;
}

const NAMES: Readonly<Record<string, string>> = {
	crowd: 'Crowd',
	'goal-roar': 'Goal cheer',
	kick: 'Kick',
	'music-match': 'Music',
	whistle: 'Whistle'
};

/** The plain name a child reads for a sound's role. An unknown role shows as it is written. */
export const soundName = (role: string): string => (Object.hasOwn(NAMES, role) ? (NAMES[role] ?? role) : role);

/** The credits of every published sound, read from `sounds.json` when the site is built. */
export const SOUND_CREDITS: readonly SoundCredit[] = sounds.sounds.map((sound) => {
	const { author, licenseCode, sourceUri } = sound.attribution;
	const base = { role: sound.role, author, licenseCode, sourceUri };
	return 'changes' in sound.attribution
		? { ...base, changes: sound.attribution.changes }
		: base;
});
