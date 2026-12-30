import type { MangaEpisode } from './mangaData';

export function formatEpisodeLabel(
	episode: MangaEpisode,
	options: { includeTitle?: boolean } = {},
): string {
	// 番外編（ri_りれきしょ など）は話数を持たないのでタイトルだけを出す
	if (!Number.isFinite(Number(episode.Index))) return episode.Title;

	const label = `第${episode.Index}話`;
	return options.includeTitle ? `${label} ${episode.Title}` : label;
}
