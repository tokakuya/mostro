import { formatEpisodeLabel } from './episodeLabel';
import type { MangaEpisode } from './mangaData';

/** TOP の「続きから読む」(ResumeReading.astro) と共有する localStorage のキー */
export const LAST_READ_KEY = 'last-read';

export function saveLastRead(episode: MangaEpisode) {
	try {
		localStorage.setItem(
			LAST_READ_KEY,
			JSON.stringify({
				page: String(episode.Index),
				label: formatEpisodeLabel(episode, { includeTitle: true }),
			}),
		);
	} catch {
		// プライベートモードなどで保存できなくても閲覧には影響させない
	}
}

export function setEpisodeTitle(episode: MangaEpisode) {
	document.title = `${formatEpisodeLabel(episode, { includeTitle: true })} | 桃色CODE`;
}
