<template>
  <div ref="root" class="viewer-content">
    <div v-if="canShowBefore" class="nav-row">
      <button class="btn-nav" type="button" @click="beforeContent">▲前のお話▲</button>
    </div>

    <div v-for="{ index: i, page } in visiblePages" :key="`ep-${i}`" class="episode-block" :data-episode-position="i">
      <h2 class="episode-title">{{ episodeLabel(page) }}</h2>
      <img
        v-for="(name, j) in page.ImageUrl"
        :key="`img-${i}-${j}`"
        :src="name"
        :width="page.ImageSize[j]?.[0]"
        :height="page.ImageSize[j]?.[1]"
        :alt="`${episodeLabel(page)} ${j + 1}枚目`"
        class="img4koma"
        :loading="i === range.max ? 'eager' : 'lazy'"
        decoding="async"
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
      <template v-else>
        <p class="end-note">ここまでが最新話です</p>
        <a class="btn-nav" href="/">TOPへ戻る</a>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import type { MangaEpisode, ViewerEpisode } from '../lib/mangaData';
import { formatEpisodeLabel } from '../lib/episodeLabel';
import { saveLastRead, setEpisodeDocumentTitle } from '../lib/readingProgress';

function debounce<T extends (...args: any[]) => void>(fn: T, wait: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

const props = withDefaults(
  defineProps<{
    mangaEpisodes: ViewerEpisode[];
    initialPage?: string;
  }>(),
  {
    initialPage: '1',
  },
);

const pages = computed(() => props.mangaEpisodes ?? []);
const visibleIndices = ref<number[]>(createInitialIndices(resolvePageParam(), pages.value));

const root = ref<HTMLElement>();
const currentIndex = ref(visibleIndices.value[0]);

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
    img.src = name;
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

function episodeLabel(episode: MangaEpisode) {
  return formatEpisodeLabel(episode, { includeTitle: true });
}

function addContent(step = 1) {
  if (pages.value.length === 0 || !canShowAfter.value) return;
  visibleIndices.value.push(range.value.max + step);
}

function beforeContent() {
  if (pages.value.length === 0 || !canShowBefore.value) return;
  visibleIndices.value.unshift(range.value.min - 1);
  nextTick(updateCurrentEpisode);
}

function bottomVisible() {
  const scrollY = window.scrollY;
  const visible = window.innerHeight;
  const pageHeight = document.documentElement.scrollHeight;
  return visible + scrollY + 2 >= pageHeight || pageHeight < visible;
}

/** 画面の上から 40% の位置にある話を「いま読んでいる話」とみなす */
function updateCurrentEpisode() {
  if (!canShowAfter.value && bottomVisible()) {
    currentIndex.value = range.value.max;
    return;
  }
  const line = window.innerHeight * 0.4;
  let current = range.value.min;
  for (const block of root.value?.querySelectorAll<HTMLElement>('[data-episode-position]') ?? []) {
    if (block.getBoundingClientRect().top > line) break;
    current = Number(block.dataset.episodePosition);
  }
  currentIndex.value = current;
}

const onScroll = debounce(() => {
  updateCurrentEpisode();
  if (bottomVisible()) addContent();
}, 200);

watch(
  currentIndex,
  (index, previous) => {
    const episode = pages.value[index];
    if (!episode) return;
    setEpisodeDocumentTitle(episode);
    saveLastRead(episode);

    // 開いた直後は ?page=latest などの URL をそのまま残し、別の話へ進んだときだけ書き換える
    if (previous === undefined) return;
    const url = new URL(window.location.href);
    url.searchParams.set('page', String(episode.Index));
    window.history.replaceState(window.history.state, '', url);
  },
  { immediate: true },
);

onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }));
onUnmounted(() => window.removeEventListener('scroll', onScroll));

watch(
  () => props.initialPage,
  () => {
    visibleIndices.value = createInitialIndices(resolvePageParam(), pages.value);
  },
);

defineOptions({
  name: 'ViewerContent',
});

function createInitialIndices(page: string, episodes: MangaEpisode[]) {
  if (episodes.length === 0) return [0];

  const pageInt = Number.parseInt(page, 10);

  if (page === 'latest') {
    return [episodes.length - 1];
  }

  if (Number.isFinite(pageInt) && pageInt > 0) {
    const idx = episodes.findIndex((v) => String(v.Index) === page);
    return [idx >= 0 ? idx : 0];
  }

  return [0];
}

function resolvePageParam(): string {
  if (typeof window !== 'undefined') {
    const fromUrl = new URLSearchParams(window.location.search).get('page');
    if (fromUrl) return fromUrl;
  }
  return props.initialPage;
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
  height: auto;
  display: block;
}

.episode-title {
  padding: 8px 12px;
  font-size: 14px;
  font-weight: 600;
}

.end-note {
  margin-bottom: 10px;
  font-size: 12px;
  opacity: 0.7;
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
  display: inline-block;
  padding: 8px 16px;
  font-size: 12px;
  cursor: pointer;
}
</style>

