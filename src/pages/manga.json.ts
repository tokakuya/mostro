import type { APIRoute } from 'astro';
import { getMangaEpisodes } from '../lib/mangaData';

export const prerender = true;

export const GET: APIRoute = () => {
	// 公開データの形は変えない（ImageSize はサイト内部用）
	const episodes = getMangaEpisodes().map(({ Index, Title, ImageUrl }) => ({ Index, Title, ImageUrl }));

	return new Response(JSON.stringify(episodes), {
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
		},
	});
};
