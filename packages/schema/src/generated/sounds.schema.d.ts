// Generated from schemas/v1 by `pnpm run generate`. Do not edit by hand.

/**
 * Every sound file the API serves, with its job and credit, as served at sounds.json. Two sounds must not share a uri; the pipeline checks that.
 */
export interface SoundList {
	/**
	 * Each sound. The list is one file, so it is capped.
	 *
	 * @maxItems 200
	 */
	sounds: Sound[];
}
export interface Sound {
	/**
	 * The job of the sound: a fixed name, or line- and a lowercase slug for a recorded line.
	 */
	role: string;
	/**
	 * The sound file, as a path inside the API with no host.
	 */
	uri: string;
	/**
	 * The size of the file in bytes.
	 */
	bytes: number;
	attribution: SoundAttribution;
}
/**
 * The sound's credit and licence.
 */
export interface SoundAttribution {
	/**
	 * The sound's author, as plain text with no markup.
	 */
	author: string;
	/**
	 * The licence's SPDX id. Only CC0-1.0, CC-PDM-1.0 for the public domain, and the CC-BY versions on the SPDX list are allowed. A share-alike licence is refused.
	 */
	licenseCode: string;
	/**
	 * The sound's file page on Wikimedia Commons.
	 */
	sourceUri: string;
	/**
	 * How the file was edited, as plain text with no markup or line break, such as a cut to a loop.
	 */
	changes?: string;
}
