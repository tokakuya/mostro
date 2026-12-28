import type { MangaEpisode } from './mangaData';

/**
 * 話数の表示名。りれきしょ ("ri") は話数を持たないのでタイトルだけを返す。
 * クライアントからも使うため、全画像を import する mangaData.ts とは分けている。
 */
export function formatEpisodeLabel(
	episode: Pick<MangaEpisode, 'Index' | 'Title'>,
	options: { includeTitle?: boolean } = {},
): string {
	if (episode.Index === 'ri') return episode.Title;
	const label = `第${episode.Index}話`;
	return options.includeTitle ? `${label} ${episode.Title}` : label;
}
