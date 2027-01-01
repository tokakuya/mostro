/** WebP を読み込めなかったときは srcset を外し、src の元画像 (JPEG) を表示する */
export function useOriginalImage(event: Event) {
	(event.currentTarget as HTMLImageElement).removeAttribute('srcset');
}
