import type { SoundName } from './tones.ts';

interface FileReply {
	readonly ok: boolean;
	json(): Promise<unknown>;
	arrayBuffer(): Promise<ArrayBuffer>;
}

/** Fetches a path from the site's own origin. */
export type FetchFile = (path: string) => Promise<FileReply>;

const SOUND_LIST_PATH = '/api/v1/sounds.json';
const API_ROOT = '/api/v1/';
// A listed file is one MP3 directly under `sounds/`. Anything else is never fetched.
const SOUND_URI = /^sounds\/[a-z0-9-]+\.mp3$/;

export const MUSIC_ROLE = 'music-match';
export const FILE_MUSIC_LEVEL = 0.15;
export const CALM_FILE_MUSIC_LEVEL = 0.07;

/** The effects that have a file. `right` and `wrong` stay tones. */
export const EFFECT_ROLES: Partial<Record<SoundName, string>> = {
	whistle: 'whistle',
	goal: 'goal-roar',
	kick: 'kick'
};

interface ListedSound {
	readonly role: string;
	readonly uri: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

function listedSounds(data: unknown): readonly ListedSound[] {
	if (!isRecord(data)) return [];
	const { sounds } = data;
	if (!Array.isArray(sounds)) return [];
	const listed: ListedSound[] = [];
	for (const item of sounds as unknown[]) {
		if (!isRecord(item)) continue;
		const { role, uri } = item;
		if (typeof role === 'string' && typeof uri === 'string' && SOUND_URI.test(uri)) {
			listed.push({ role, uri });
		}
	}
	return listed;
}

async function readList(fetchFile: FetchFile): Promise<readonly ListedSound[]> {
	try {
		const reply = await fetchFile(SOUND_LIST_PATH);
		return reply.ok ? listedSounds(await reply.json()) : [];
	} catch {
		return [];
	}
}

/**
 * Fetches the list once, then each file once, and decodes it. Calls `onDecoded` for each file that
 * works. It never rejects: a file that fails is left out.
 */
export async function loadSounds(
	fetchFile: FetchFile,
	decode: (data: ArrayBuffer) => Promise<object>,
	onDecoded: (role: string, buffer: object) => void
): Promise<void> {
	const listed = await readList(fetchFile);
	await Promise.all(
		listed.map(async ({ role, uri }) => {
			try {
				const reply = await fetchFile(`${API_ROOT}${uri}`);
				if (!reply.ok) return;
				onDecoded(role, await decode(await reply.arrayBuffer()));
			} catch {
				// The tone plays instead.
			}
		})
	);
}
