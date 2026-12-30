import type { MangaEpisode } from './mangaData';

/** TOP の「続きから読む」(MainPanel.astro) と共有する localStorage キー */
export const LAST_READ_KEY = 'last-read';

export type LastRead = {
	index: string;
	label: string;
};

export function saveLastRead(episode: MangaEpisode, label: string) {
	const value: LastRead = { index: String(episode.Index), label };
	try {
		localStorage.setItem(LAST_READ_KEY, JSON.stringify(value));
	} catch {}
}
