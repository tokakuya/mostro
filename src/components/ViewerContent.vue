<template>
  <div class="viewer-content">
    <div v-if="canShowBefore" class="nav-row">
      <button class="btn-nav" type="button" @click="beforeContent">▲前のお話▲</button>
    </div>

    <div
      v-for="{ index: i, page } in visiblePages"
      :key="`ep-${i}`"
      ref="blocks"
      class="episode-block"
      :data-episode-index="i"
    >
      <img
        v-for="(name, j) in page.ImageUrl"
        :key="`img-${i}-${j}`"
        :src="toImageSrc(page, name)"
        :data-fallback-src="toFallbackImageSrc(page, name)"
        :alt="formatEpisodeLabel(page, { includeTitle: true })"
        :width="page.ImageSize[j]?.[0]"
        :height="page.ImageSize[j]?.[1]"
        class="img4koma"
        :loading="i === range.max ? 'eager' : 'lazy'"
        decoding="async"
        @error="onImageError"
      />
    </div>

    <div class="nav-row">
      <button
        v-if="canShowAfter"
        class="btn-nav"
        type="button"
        @click="addContent()"
      >
        ▼続きを表示▼
      </button>
      <p v-else class="viewer-end">最新話まで読みました。<a href="/">TOPへ戻る</a></p>
    </div>

    <nav v-if="currentPage" class="viewer-bar" aria-label="話の移動">
      <a v-if="prevPage" :href="episodeHref(prevPage)" rel="prev">‹ 前の話</a>
      <span v-else aria-hidden="true"></span>
      <span class="viewer-bar-label">{{ formatEpisodeLabel(currentPage, { includeTitle: true }) }}</span>
      <a v-if="nextPage" :href="episodeHref(nextPage)" rel="next">次の話 ›</a>
      <span v-else aria-hidden="true"></span>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { formatEpisodeLabel } from '../lib/episodeLabel';
import type { MangaEpisode } from '../lib/mangaData';
import { saveLastRead, setEpisodeTitle } from '../lib/readingProgress';
import { findEpisodeByPage, hasPageParam, readPageParamFromLocation } from '../lib/viewerPage';

function debounce<T extends (...args: any[]) => void>(fn: T, wait: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

const props = defineProps<{
  mangaEpisodes: MangaEpisode[];
}>();

const pages = computed(() => props.mangaEpisodes ?? []);
const visibleIndices = ref<number[]>([initialIndex()]);

/** いま読んでいる話。スクロールに合わせて更新する */
const currentIndex = ref(visibleIndices.value[0]);
const blocks = ref<HTMLElement[]>([]);
const currentPage = computed(() => pages.value[currentIndex.value]);
const prevPage = computed(() => pages.value[currentIndex.value - 1]);
const nextPage = computed(() => pages.value[currentIndex.value + 1]);

const range = computed(() => {
  if (visibleIndices.value.length === 0) {
    return { min: -1, max: -1 };
  }
  return {
    min: Math.min(...visibleIndices.value),
    max: Math.max(...visibleIndices.value),
  };
});

const visiblePages = computed(() =>
  visibleIndices.value.flatMap((i) => {
    const page = pages.value[i];
    return page ? [{ index: i, page }] : [];
  }),
);

const canShowBefore = computed(() => visibleIndices.value.length > 0 && range.value.min > 0);
const canShowAfter = computed(
  () => visibleIndices.value.length > 0 && pages.value.length - 1 > range.value.max,
);

const preloadedEpisodeIndices = new Set<number>();

function shouldPreloadNextEpisode(): boolean {
  if (typeof navigator === 'undefined') return true;
  const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  if (!connection) return true;
  if (connection.saveData) return false;
  const slowTypes = new Set(['slow-2g', '2g']);
  if (connection.effectiveType && slowTypes.has(connection.effectiveType)) return false;
  return true;
}

function preloadEpisodeByIndex(index: number) {
  if (index < 0 || index >= pages.value.length) return;
  if (preloadedEpisodeIndices.has(index)) return;

  const page = pages.value[index];
  if (!page) return;

  preloadedEpisodeIndices.add(index);

  for (const name of page.ImageUrl) {
    const img = new Image();
    img.decoding = 'async';
    const primary = toImageSrc(page, name);
    const fallback = toFallbackImageSrc(page, name);
    img.onerror = () => {
      if (!fallback) return;
      const fallbackUrl = new URL(fallback, window.location.origin).href;
      if (img.src !== fallbackUrl) img.src = fallback;
    };
    img.src = primary;
  }
}

function schedulePreloadNextEpisode() {
  if (!shouldPreloadNextEpisode()) return;
  const nextIndex = range.value.max + 1;
  if (nextIndex < 0 || nextIndex >= pages.value.length) return;

  const run = () => preloadEpisodeByIndex(nextIndex);
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    window.requestIdleCallback(run, { timeout: 2000 });
  } else {
    setTimeout(run, 0);
  }
}

watch(
  () => [range.value.max, pages.value.length] as const,
  () => schedulePreloadNextEpisode(),
  { immediate: true },
);

function addContent(step = 1) {
  if (pages.value.length === 0 || !canShowAfter.value) return;
  visibleIndices.value.push(range.value.max + step);
}

function beforeContent() {
  if (pages.value.length === 0 || !canShowBefore.value) return;
  visibleIndices.value.unshift(range.value.min - 1);
  nextTick(updateCurrentIndex);
}

function bottomVisible() {
  const scrollY = window.scrollY;
  const visible = window.innerHeight;
  const pageHeight = document.documentElement.scrollHeight;
  return visible + scrollY + 2 >= pageHeight || pageHeight < visible;
}

const onScroll = debounce(() => {
  if (!mounted) return;
  updateCurrentIndex();
  if (bottomVisible()) addContent();
}, 200);

/** ← → キーで、下のバーと同じ向きに前後の話へ移る */
function onKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.repeat || event.isComposing) return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  // 話の検索欄などでの操作は邪魔しない
  if (event.target instanceof Element && event.target.closest('input, textarea, select')) return;

  const page =
    event.key === 'ArrowLeft' ? prevPage.value : event.key === 'ArrowRight' ? nextPage.value : undefined;
  if (!page) return;
  event.preventDefault();
  window.location.assign(episodeHref(page));
}

/** 画面の中央より上から始まっている最後の話を「いま読んでいる話」とみなす */
function updateCurrentIndex() {
  const middle = window.innerHeight / 2;
  const started = blocks.value
    .filter((el) => el.getBoundingClientRect().top <= middle)
    .map((el) => Number(el.dataset.episodeIndex));
  currentIndex.value = started.length > 0 ? Math.max(...started) : range.value.min;
}

let mounted = false;
let previousScrollRestoration: ScrollRestoration = 'auto';

onMounted(() => {
  mounted = true;
  // 再読み込み時は URL の話を先頭から表示する。以前のスクロール量を復元すると別の話へ飛んでしまう
  previousScrollRestoration = window.history.scrollRestoration;
  window.history.scrollRestoration = 'manual';
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('keydown', onKeydown);

  if (!currentPage.value) return;
  setEpisodeTitle(currentPage.value);
  if (hasPageParam()) saveLastRead(currentPage.value);
});
onUnmounted(() => {
  mounted = false;
  window.history.scrollRestoration = previousScrollRestoration;
  window.removeEventListener('scroll', onScroll);
  window.removeEventListener('keydown', onKeydown);
});

// 読み進めた位置を URL・タブ名・「続きから読む」に反映する
watch(currentPage, (page) => {
  if (!page) return;
  window.history.replaceState(window.history.state, '', episodeHref(page));
  setEpisodeTitle(page);
  saveLastRead(page);
});

function episodeHref(page: MangaEpisode) {
  return `/viewer?page=${encodeURIComponent(String(page.Index))}`;
}

function toImageSrc(page: MangaEpisode, filename: string) {
  if (isAbsoluteImageUrl(filename)) return filename;
  const { deployPath } = buildImagePaths(page, filename);
  return deployPath;
}

function toFallbackImageSrc(page: MangaEpisode, filename: string) {
  if (isAbsoluteImageUrl(filename)) return filename;
  const { devPath } = buildImagePaths(page, filename);
  return devPath;
}

function isAbsoluteImageUrl(path: string) {
  return path.startsWith('/') || path.startsWith('http://') || path.startsWith('https://');
}

function buildImagePaths(page: MangaEpisode, filename: string) {
  const folder = encodeURIComponent(`${page.Index}_${page.Title}`);
  const file = encodeURIComponent(filename);
  const deploy = `/manga/${folder}/${file}`;
  const dev = `/src/assets/manga/${folder}/${file}`;

  // dev中は /src/assets/manga を優先、build後は /manga を優先
  const primary = import.meta.env.DEV ? dev : deploy;
  const fallback = import.meta.env.DEV ? deploy : dev;

  return {
    deployPath: primary,
    devPath: fallback,
  };
}

function onImageError(event: Event) {
  const img = event.currentTarget as HTMLImageElement | null;
  if (!img) return;

  const fallback = img.dataset.fallbackSrc;
  if (!fallback) return;

  const currentPath = new URL(img.src, window.location.origin).pathname;
  if (currentPath === fallback) return;

  img.src = fallback;
}

defineOptions({
  name: 'ViewerContent',
});

function initialIndex() {
  const episode = findEpisodeByPage(readPageParamFromLocation(), pages.value);
  return episode ? pages.value.indexOf(episode) : 0;
}
</script>

<style scoped>
.viewer-content {
  width: 100%;
}

.episode-block {
  margin-bottom: 12px;
}

.img4koma {
  width: 100%;
  display: block;
}

.nav-row {
  text-align: center;
  padding: 10px 0;
}

.btn-nav {
  border: 1px solid var(--color-base-300);
  background: var(--color-base-100);
  color: var(--color-base-content);
  border-radius: 9999px;
  padding: 4px 10px;
  font-size: 12px;
  cursor: pointer;
}

.viewer-end {
  font-size: 14px;
}

.viewer-end a {
  text-decoration: underline;
}

.viewer-bar {
  position: sticky;
  bottom: 0;
  display: grid;
  grid-template-columns: 5.5rem minmax(0, 1fr) 5.5rem;
  align-items: center;
  border-top: 1px solid var(--color-base-300);
  background: var(--color-base-100);
  padding-bottom: env(safe-area-inset-bottom);
  font-size: 14px;
}

.viewer-bar a {
  padding: 12px;
  white-space: nowrap;
}

.viewer-bar a[rel='next'] {
  text-align: right;
}

.viewer-bar-label {
  overflow: hidden;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

