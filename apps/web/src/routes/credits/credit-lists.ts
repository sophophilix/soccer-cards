import commentary from '../../../../../data/api/v1/commentary.json';
import credits from '../../../../../data/api/v1/credits.json';
import players from '../../../../../data/api/v1/players.json';

/** The voice programs the commentary names. */
export interface VoiceCredit {
	readonly voices: string;
	readonly programs: readonly {
		readonly title: string;
		readonly licenseCode: string;
		readonly sourceUri: string;
	}[];
}

/** What the credits page shows about one photo. */
export interface PhotoCredit {
	readonly playerName: string;
	readonly author: string;
	readonly licenseCode: string;
	readonly sourceUri: string;
	readonly changes?: string;
}

interface ListedPhoto {
	readonly player: string;
	readonly attribution: {
		readonly author: string;
		readonly licenseCode: string;
		readonly sourceUri: string;
		readonly changes?: string;
	};
}

interface ListedPlayer {
	readonly name: string;
	readonly displayName: string;
}

/** The voice credit, or nothing when the commentary publishes none. */
export const voiceCreditOf = (credit: VoiceCredit | undefined): VoiceCredit | undefined => credit;

/** One row per photo, sorted by player name. A player we can't name shows by path. */
export function photoCreditsOf(
	listed: readonly ListedPhoto[],
	known: readonly ListedPlayer[]
): readonly PhotoCredit[] {
	const names = new Map(known.map((player) => [player.name, player.displayName]));
	return listed
		.map(({ player, attribution }): PhotoCredit => {
			const { author, licenseCode, sourceUri, changes } = attribution;
			const base = { playerName: names.get(player) ?? player, author, licenseCode, sourceUri };
			return changes === undefined ? base : { ...base, changes };
		})
		.sort((a, b) => a.playerName.localeCompare(b.playerName));
}

/** The voice credit, read from `commentary.json` when the site is built. */
export const VOICE_CREDIT: VoiceCredit | undefined = voiceCreditOf(
	(commentary as { credit?: VoiceCredit }).credit
);

/** Every photo credit, read from the published data when the site is built. */
export const PHOTO_CREDITS: readonly PhotoCredit[] = photoCreditsOf(
	credits.credits,
	players.players
);
