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
	kick: 'Kick',
	'music-match': 'Music',
	whistle: 'Whistle'
};

/** The plain name a child reads for a sound's role. An unknown role shows as it is written. */
export const soundName = (role: string): string =>
	Object.hasOwn(NAMES, role) ? (NAMES[role] ?? role) : role;

/** The file name in a Commons page address, as words. Anything else shows as it is written. */
export function sourceFileName(sourceUri: string): string {
	const name = sourceUri.split('/File:')[1];
	if (name === undefined) return sourceUri;
	try {
		return decodeURIComponent(name).replaceAll('_', ' ');
	} catch {
		return name.replaceAll('_', ' ');
	}
}

interface ListedSound {
	readonly role: string;
	readonly attribution: {
		readonly author: string;
		readonly licenseCode: string;
		readonly sourceUri: string;
		readonly changes?: string;
	};
}

/** The credits for a sound list. The dropped goal cheer is left out while the list still holds it. */
export function creditsOf(listed: readonly ListedSound[]): readonly SoundCredit[] {
	return listed
		.filter((sound) => sound.role !== 'goal-roar')
		.map((sound) => {
			const { author, licenseCode, sourceUri, changes } = sound.attribution;
			const base = { role: sound.role, author, licenseCode, sourceUri };
			return changes === undefined ? base : { ...base, changes };
		});
}

/** The credits of every published sound, read from `sounds.json` when the site is built. */
export const SOUND_CREDITS: readonly SoundCredit[] = creditsOf(sounds.sounds);
