import type { MangaEpisode } from './mangaData';
import { formatEpisodeLabel } from './episodeLabel';

const LAST_READ_KEY = 'last-read';

/** 最後に読んだ話をこの端末にだけ保存する（TOP の「続きから読む」で使う） */
export function saveLastRead(episode: MangaEpisode) {
	try {
		localStorage.setItem(LAST_READ_KEY, String(episode.Index));
	} catch {}
}

export function loadLastRead(): string | null {
	try {
		return localStorage.getItem(LAST_READ_KEY);
	} catch {
		return null;
	}
}

export function setEpisodeDocumentTitle(episode: MangaEpisode) {
	document.title = `${formatEpisodeLabel(episode, { includeTitle: true })} | 桃色CODE`;
}
