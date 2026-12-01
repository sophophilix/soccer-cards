// Generated from schemas/v1 by `pnpm run generate`. Do not edit by hand.

/**
 * A lead line has a level. A second line has tags and a kind.
 */
export type CommentaryLine = LeadLine | SecondLine;

/**
 * The spoken match commentary, as served at commentary.json: the credit for the voice programs and every recorded line. Two lines must not share an id or a uri; the pipeline checks that.
 */
export interface CommentaryList {
	credit: CommentaryCredit;
	/**
	 * Each recorded line. The list is one file, so it is capped.
	 *
	 * @maxItems 200
	 */
	lines: CommentaryLine[];
}
/**
 * The credit for the programs that made the voices.
 */
export interface CommentaryCredit {
	/**
	 * Who speaks, as plain text, such as Computer voices made with Kokoro and Chatterbox.
	 */
	voices: string;
	/**
	 * The open source programs that made the voices.
	 *
	 * @minItems 1
	 */
	programs: [CommentaryProgram, ...CommentaryProgram[]];
}
export interface CommentaryProgram {
	/**
	 * The program's name, as plain text.
	 */
	name: string;
	/**
	 * The program's licence, as an SPDX id: Apache-2.0 or MIT.
	 */
	licenseCode: string;
	/**
	 * Where the program's source is, as an https address.
	 */
	sourceUri: string;
}
export interface LeadLine {
	/**
	 * The line's name.
	 */
	id: string;
	/**
	 * Who says the line.
	 */
	speaker: 'lead';
	/**
	 * The match moment the line is for.
	 */
	event: string;
	/**
	 * How big the moment is: calm, building or huge.
	 */
	level: string;
	/**
	 * What is said, as plain text.
	 */
	text: string;
	/**
	 * The sound file, as a path inside the API with no host.
	 */
	uri: string;
	/**
	 * The size of the file in bytes.
	 */
	bytes: number;
}
export interface SecondLine {
	/**
	 * The line's name.
	 */
	id: string;
	/**
	 * Who says the line.
	 */
	speaker: 'second';
	/**
	 * The match moment the line is for.
	 */
	event: string;
	/**
	 * When the line fits.
	 *
	 * @minItems 1
	 *
	 * Items: A moment the line fits.
	 */
	tags: [string, ...string[]];
	/**
	 * Whether the line is a feeling or a view.
	 */
	kind: string;
	/**
	 * What is said, as plain text.
	 */
	text: string;
	/**
	 * The sound file, as a path inside the API with no host.
	 */
	uri: string;
	/**
	 * The size of the file in bytes.
	 */
	bytes: number;
}
