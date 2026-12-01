// Generated from schemas/v1 by `pnpm run generate`. Do not edit by hand.

/**
 * A lead line has a level. A second line has tags and a kind.
 */
export type CommentaryLine = LeadLine | SecondLine;
/**
 * The line's name, a lowercase slug.
 */
export type LineId = string;
/**
 * The match moment the line is for.
 */
export type LineEvent =
	| 'shot'
	| 'goal'
	| 'save'
	| 'wide'
	| 'fulltime'
	| 'pk-goal'
	| 'pk-save'
	| 'pk-miss'
	| 'kickoff'
	| 'ball-won'
	| 'halftime';
/**
 * What is said, as plain text of at most 120 characters.
 */
export type LineText = string;
/**
 * The sound file, as a path inside the API with no host.
 */
export type LineUri = string;
/**
 * The size of the file in bytes.
 */
export type LineBytes = number;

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
	 * @maxItems 10
	 */
	programs:
		| [CommentaryProgram]
		| [CommentaryProgram, CommentaryProgram]
		| [CommentaryProgram, CommentaryProgram, CommentaryProgram]
		| [CommentaryProgram, CommentaryProgram, CommentaryProgram, CommentaryProgram]
		| [
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram
		  ]
		| [
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram
		  ]
		| [
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram
		  ]
		| [
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram
		  ]
		| [
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram
		  ]
		| [
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram,
				CommentaryProgram
		  ];
}
export interface CommentaryProgram {
	/**
	 * The program's name, as plain text.
	 */
	name: string;
	/**
	 * The program's licence, as an SPDX id.
	 */
	licenseCode: 'Apache-2.0' | 'MIT';
	/**
	 * Where the program's source is, as an https address.
	 */
	sourceUri: string;
}
export interface LeadLine {
	id: LineId;
	speaker: 'lead';
	event: LineEvent;
	/**
	 * How big the moment is.
	 */
	level: 'calm' | 'building' | 'huge';
	text: LineText;
	uri: LineUri;
	bytes: LineBytes;
}
export interface SecondLine {
	id: LineId;
	speaker: 'second';
	event: LineEvent;
	/**
	 * When the line fits.
	 *
	 * @minItems 1
	 * @maxItems 6
	 */
	tags:
		| ['any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal']
		| [
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal'
		  ]
		| [
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal'
		  ]
		| [
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal'
		  ]
		| [
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal'
		  ]
		| [
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal',
				'any' | 'late-goal' | 'equaliser' | 'second-miss' | 'big-lead' | 'first-goal'
		  ];
	/**
	 * Whether the line is a feeling or a view.
	 */
	kind: 'feeling' | 'view';
	text: LineText;
	uri: LineUri;
	bytes: LineBytes;
}
