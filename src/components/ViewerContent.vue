<template>
  <div v-if="!isVintage" class="viewer-content">
    <div v-if="canShowBefore" class="nav-row">
      <button class="btn-nav" type="button" @click="beforeContent">▲前のお話▲</button>
    </div>

    <section
      v-for="{ index: i, page } in visiblePages"
      :key="`ep-${i}`"
      class="episode-block"
      :data-episode-index="i"
    >
      <h2 class="episode-title">{{ formatEpisodeLabel(page, { includeTitle: true }) }}</h2>
      <img
        v-for="(src, j) in page.ImageUrl"
        :key="src"
        :src="src"
        :width="page.ImageSize[j]?.[0]"
        :height="page.ImageSize[j]?.[1]"
        :alt="`${formatEpisodeLabel(page, { includeTitle: true })} ${j + 1}枚目`"
        class="img4koma"
        :loading="i === range.max ? 'eager' : 'lazy'"
        decoding="async"
      />
    </section>

    <div class="nav-row">
      <button
        v-if="canShowAfter"
        class="btn-nav"
        type="button"
        @click="addContent()"
      >
        ▼続きを表示▼
      </button>
      <p v-else class="end-message">最新話まで読みました。<a href="/">TOPへ戻る</a></p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import type { MangaEpisode } from '../lib/mangaData';
import { formatEpisodeLabel } from '../lib/episodeLabel';
import { saveLastRead } from '../lib/readingProgress';
import { useVintageMode } from '../lib/useVintageMode';
import { findEpisodeByPage, readPageParamFromLocation } from '../lib/viewerPage';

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

const isVintage = useVintageMode();
const pages = computed(() => props.mangaEpisodes ?? []);
const visibleIndices = ref<number[]>(indicesFromLocation());
/** いま画面に表示されている話（pages の添字） */
const currentIndex = ref(visibleIndices.value[0] ?? -1);

function indicesFromLocation(): number[] {
  const episode = findEpisodeByPage(readPageParamFromLocation(), pages.value);
  return episode ? [pages.value.indexOf(episode)] : [];
}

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

  for (const src of page.ImageUrl) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  }
}

function schedulePreloadNextEpisode() {
  if (isVintage.value || !shouldPreloadNextEpisode()) return;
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
  nextTick(updateCurrentEpisode);
}

function bottomVisible() {
  const scrollY = window.scrollY;
  const visible = window.innerHeight;
  const pageHeight = document.documentElement.scrollHeight;
  return visible + scrollY + 2 >= pageHeight || pageHeight < visible;
}

/** 画面の中央より上から始まっている最後の話を「いま読んでいる話」とみなす */
function updateCurrentEpisode() {
  const threshold = window.innerHeight / 2;
  let current = range.value.min;
  for (const block of document.querySelectorAll<HTMLElement>('[data-episode-index]')) {
    if (block.getBoundingClientRect().top > threshold) break;
    current = Number(block.dataset.episodeIndex);
  }
  currentIndex.value = current;
}

const onScroll = debounce(() => {
  if (isVintage.value) return;
  updateCurrentEpisode();
  if (bottomVisible()) addContent();
}, 200);

// 読んでいる話に URL を合わせ、再読み込みや共有で同じ話が開くようにする
watch(currentIndex, (index) => {
  const episode = pages.value[index];
  if (!episode || isVintage.value) return;
  const url = new URL(window.location.href);
  if (url.searchParams.get('page') === String(episode.Index)) return;
  url.searchParams.set('page', String(episode.Index));
  window.history.replaceState(window.history.state, '', url);
});

watch(
  [currentIndex, isVintage],
  () => {
    const episode = pages.value[currentIndex.value];
    if (!episode || isVintage.value) return;
    const label = formatEpisodeLabel(episode, { includeTitle: true });
    document.title = `${label} | 桃色CODE`;
    saveLastRead(episode, label);
  },
  { immediate: true },
);

onMounted(() => {
  // 再読み込み時は URL の話の先頭から始める（以前のスクロール量は表示話数が変わると合わない）
  window.history.scrollRestoration = 'manual';
  window.addEventListener('scroll', onScroll, { passive: true });
});
onUnmounted(() => window.removeEventListener('scroll', onScroll));

defineOptions({
  name: 'ViewerContent',
});
</script>

<style scoped>
.viewer-content {
  width: 100%;
}

.episode-block {
  margin-bottom: 12px;
}

.episode-title {
  padding: 8px 12px;
  font-size: 14px;
  font-weight: 600;
}

.end-message {
  padding: 8px 0;
  font-size: 14px;
}

.end-message a {
  text-decoration: underline;
}

.img4koma {
  width: 100%;
  height: auto;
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
</style>

