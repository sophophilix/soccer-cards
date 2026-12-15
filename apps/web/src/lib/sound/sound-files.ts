import type { SoundName, TuneName } from './tones.ts';

interface FileReply {
	readonly ok: boolean;
	json(): Promise<unknown>;
	arrayBuffer(): Promise<ArrayBuffer>;
}

/** Fetches a path from the site's own origin. */
export type FetchFile = (path: string) => Promise<FileReply>;

const SOUND_LIST_PATH = '/api/v1/sounds.json';
const COMMENTARY_LIST_PATH = '/api/v1/commentary.json';
const API_ROOT = '/api/v1/';
// A listed file is one MP3 directly under `sounds/`, or under `commentary/` for a clip. Anything
// else is never fetched.
const SOUND_URI = /^sounds\/[a-z0-9-]+\.mp3$/;
const CLIP_URI = /^commentary\/[a-z0-9-]+\.mp3$/;

// The goal cheer is dropped (ADR 0015 amendment 2). A list that still holds it is read without it.
const DROPPED_ROLES: readonly string[] = ['goal-roar'];

export const MUSIC_ROLE = 'music-match';
export const FILE_MUSIC_LEVEL = 0.15;
export const CALM_FILE_MUSIC_LEVEL = 0.07;

/** How loud the music file plays for a tune. */
export const fileLevel = (name: TuneName): number =>
	name === 'calm' ? CALM_FILE_MUSIC_LEVEL : FILE_MUSIC_LEVEL;

export const EFFECT_ROLES: Partial<Record<SoundName, string>> = {
	whistle: 'whistle',
	kick: 'kick'
};

interface Listed {
	readonly key: string;
	readonly uri: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

/** Reads the entries of `data[field]` with a string `key` and a string `uri` that fits `pattern`. */
function listed(
	data: unknown,
	field: string,
	key: string,
	pattern: RegExp,
	dropped: readonly string[] = []
): readonly Listed[] {
	const items = isRecord(data) ? data[field] : undefined;
	if (!Array.isArray(items)) return [];
	const found: Listed[] = [];
	for (const item of items as unknown[]) {
		if (!isRecord(item)) continue;
		const { [key]: name, uri } = item;
		if (
			typeof name === 'string' &&
			typeof uri === 'string' &&
			!dropped.includes(name) &&
			pattern.test(uri)
		) {
			found.push({ key: name, uri });
		}
	}
	return found;
}

/** Fetches a list once, then each file in it once, and decodes it. A file that fails is left out. */
async function loadListed(
	fetchFile: FetchFile,
	listPath: string,
	parse: (data: unknown) => readonly Listed[],
	decode: (data: ArrayBuffer) => Promise<object>,
	onDecoded: (key: string, buffer: object) => void
): Promise<void> {
	let files: readonly Listed[] = [];
	try {
		const reply = await fetchFile(listPath);
		if (reply.ok) files = parse(await reply.json());
	} catch {
		return;
	}
	await Promise.all(
		files.map(async ({ key, uri }) => {
			try {
				const reply = await fetchFile(`${API_ROOT}${uri}`);
				if (!reply.ok) return;
				onDecoded(key, await decode(await reply.arrayBuffer()));
			} catch {
				// A tone plays instead, or the line is skipped.
			}
		})
	);
}

/** Loads the sound list and its files, calling `onDecoded` for each that works. It never rejects. */
export function loadSounds(
	fetchFile: FetchFile,
	decode: (data: ArrayBuffer) => Promise<object>,
	onDecoded: (role: string, buffer: object) => void
): Promise<void> {
	const parse = (data: unknown) => listed(data, 'sounds', 'role', SOUND_URI, DROPPED_ROLES);
	return loadListed(fetchFile, SOUND_LIST_PATH, parse, decode, onDecoded);
}

/** Loads the commentary list and its clips and returns the decoded clips by line id. It never rejects. */
export async function loadCommentary(
	fetchFile: FetchFile,
	decode: (data: ArrayBuffer) => Promise<object>
): Promise<Readonly<Record<string, object>>> {
	const clips: (readonly [string, object])[] = [];
	const parse = (data: unknown) => listed(data, 'lines', 'id', CLIP_URI);
	await loadListed(fetchFile, COMMENTARY_LIST_PATH, parse, decode, (id, buffer) => {
		clips.push([id, buffer]);
	});
	return Object.fromEntries(clips);
}
