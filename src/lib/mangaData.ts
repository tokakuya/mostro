import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
export { formatEpisodeLabel } from './episodeLabel';
import { comparePageKeys, parseMangaFilename } from './mangaParse';

const mangaImages = import.meta.glob<{ default: ImageMetadata }>(
	'../assets/manga/*/*.jpg',
	{ eager: true },
);

export interface MangaData {
	episodes: MangaEpisode[];
}

export type MangaEpisode = {
	Index: number | string;
	Title: string;
	ImageUrl: string[];
	/** ImageUrl と同じ並びの [幅, 高さ]。読み込み前に表示領域を確保するために使う */
	ImageSize: [number, number][];
};

export type ViewerEpisode = MangaEpisode & {
	/** ImageUrl と同じ並びの srcset。元の JPEG は1枚平均 700KB 以上あるため、画面幅に合う WebP を選ばせる */
	ImageSrcSet: string[];
};

function buildEpisodes(): MangaEpisode[] {
	const episodeMap: Record<string, MangaEpisode> = {};
	const pageKeyMap: Record<string, string[]> = {};

	for (const [path, mod] of Object.entries(mangaImages)) {
		let [index, title] = path
			.replace('../assets/manga/', '')
			.replace(/\/.*\.jpg$/, '')
			.split('_');

		const imageFilename = path.replace(/^.*\//, '');
		const imageURL = mod.default.src;

		if (!episodeMap[index]) {
			episodeMap[index] = {
				Index: index,
				Title: title,
				ImageUrl: [],
				ImageSize: [],
			};
			pageKeyMap[index] = [];
		}

		episodeMap[index].ImageUrl.push(imageURL);
		episodeMap[index].ImageSize.push([mod.default.width, mod.default.height]);
		pageKeyMap[index].push(imageFilename);
	}

	return Object.values(episodeMap)
		.map((ep) => {
			const keys = pageKeyMap[String(ep.Index)] ?? [];
			const indexed = ep.ImageUrl.map((url, i) => ({ url, size: ep.ImageSize[i], key: keys[i] ?? '' }));
			indexed.sort((a, b) => {
				const pageA = parseMangaFilename(a.key)?.pageKey ?? [0];
				const pageB = parseMangaFilename(b.key)?.pageKey ?? [0];
				return comparePageKeys(pageA, pageB);
			});
			return {
				...ep,
				ImageUrl: indexed.map((v) => v.url),
				ImageSize: indexed.map((v) => v.size),
			};
		})
		.sort((a, b) => episodeSortKey(a.Index) - episodeSortKey(b.Index));
}

/** Index は数値順。"ri" のみ 80 と 81 の間（80.5 相当） */
function episodeSortKey(index: number | string): number {
	if (index === 'ri') return 80.5;
	return Number(index);
}

let cachedEpisodes: MangaEpisode[] | undefined;

export function getMangaEpisodes(): MangaEpisode[] {
	cachedEpisodes ??= buildEpisodes();
	return cachedEpisodes;
}

/** 表示幅 820px（ContentColumn）の等倍と、スマホの高解像度画面を想定した幅。これに元画像の幅を加える */
const VIEWER_IMAGE_WIDTHS = [820, 1240];

async function buildSrcSet(image: ImageMetadata): Promise<string> {
	const widths = [...VIEWER_IMAGE_WIDTHS.filter((width) => width < image.width), image.width];
	const { srcSet } = await getImage({ src: image, format: 'webp', quality: 80, widths });
	return srcSet.attribute;
}

/** ビューアー用に、軽量画像の srcset を加えた一覧を返す */
export async function getViewerEpisodes(): Promise<ViewerEpisode[]> {
	const imageByUrl = new Map(Object.values(mangaImages).map((mod) => [mod.default.src, mod.default]));
	return Promise.all(
		getMangaEpisodes().map(async (episode) => ({
			...episode,
			ImageSrcSet: await Promise.all(episode.ImageUrl.map((url) => buildSrcSet(imageByUrl.get(url)!))),
		})),
	);
}
