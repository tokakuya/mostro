import type { MangaEpisode } from './mangaData';

/** URL の ?page= パラメータからエピソードを解決する */
export function findEpisodeByPage(
	page: string | null | undefined,
	episodes: MangaEpisode[],
): MangaEpisode | undefined {
	if (episodes.length === 0) return undefined;
	if (!page || page === '') return episodes[0];

	if (page === 'latest') return episodes.at(-1);

	const idx = episodes.findIndex((episode) => String(episode.Index) === page);
	return idx >= 0 ? episodes[idx] : episodes[0];
}

export function readPageParamFromLocation(): string {
	if (typeof window === 'undefined') return '1';
	return new URLSearchParams(window.location.search).get('page') ?? '1';
}

/** 話数を指定して開いたか（/viewer だけで開いた場合は false） */
export function hasPageParam(): boolean {
	return Boolean(new URLSearchParams(window.location.search).get('page'));
}

/** ?page= で指定された話が存在しないか（指定なしと latest は存在する扱い） */
export function isUnknownPage(page: string, episodes: Pick<MangaEpisode, 'Index'>[]): boolean {
	if (!page || page === 'latest') return false;
	return !episodes.some((episode) => String(episode.Index) === page);
}
