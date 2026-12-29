import type { MangaEpisode } from './mangaData';

/** 話数は数値のほか、番外編の "ri"（りれきしょ）がある。番外編は「第○話」を付けずタイトルのみ表示する */
export function formatEpisodeLabel(
	episode: Pick<MangaEpisode, 'Index' | 'Title'>,
	options: { includeTitle?: boolean } = {},
): string {
	if (!Number.isFinite(Number(episode.Index))) return episode.Title;
	const label = `第${episode.Index}話`;
	return options.includeTitle ? `${label} ${episode.Title}` : label;
}
