import { onMounted, onUnmounted, ref } from 'vue';

const readVintage = () => document.documentElement.getAttribute('data-vintage') === 'true';

/** <html data-vintage> に追従する。表示中のモードのビューアーだけを動かすために使う（client:only 専用） */
export function useVintageMode() {
	const isVintage = ref(readVintage());
	const observer = new MutationObserver(() => {
		isVintage.value = readVintage();
	});

	onMounted(() =>
		observer.observe(document.documentElement, { attributeFilter: ['data-vintage'] }),
	);
	onUnmounted(() => observer.disconnect());

	return isVintage;
}
