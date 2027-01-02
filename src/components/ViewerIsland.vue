<template>
  <div ref="root">
    <div v-if="active && notFound" class="viewer-not-found">
      <p>お探しの話は見つかりませんでした。</p>
      <p><a href="/viewer?page=latest">最新話を読む</a> ／ <a href="/">TOPへ戻る</a></p>
    </div>
    <component :is="viewer" v-else-if="active" :manga-episodes="episodes" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue';
import type { MangaEpisode } from '../lib/mangaData';
import ViewerContent from './ViewerContent.vue';
import VintageViewerContent from './VintageViewerContent.vue';
import { isUnknownPage, readPageParamFromLocation } from '../lib/viewerPage';

/**
 * レイアウトは PC / モバイル / ビンテージの3つを同時に出力して CSS で切り替えるため、
 * ビューアーも複数置かれる。実際に表示されているものだけを動かす。
 */
const props = defineProps<{ variant: 'modern' | 'vintage' }>();

const viewer = computed(() => (props.variant === 'vintage' ? VintageViewerContent : ViewerContent));
/** 別の話を代わりに表示すると「続きから読む」の記録まで書き換わるため、ビューアーを動かさない */
const notFound = ref(false);
const root = ref<HTMLElement>();
const active = ref(false);
const episodes = shallowRef<MangaEpisode[]>([]);
let observer: ResizeObserver | undefined;

function updateActive() {
  // display: none の間は幅が 0 になる（表示中は親が全幅を確保している前提）
  const visible = (root.value?.offsetWidth ?? 0) > 0;
  if (visible && episodes.value.length === 0) {
    episodes.value = JSON.parse(document.getElementById('manga-data')?.textContent || '[]');
    notFound.value = isUnknownPage(readPageParamFromLocation(), episodes.value);
  }
  active.value = visible;
}

onMounted(() => {
  updateActive();
  observer = new ResizeObserver(updateActive);
  observer.observe(root.value!);
});
onUnmounted(() => observer?.disconnect());
</script>

<style scoped>
.viewer-not-found {
  padding: 48px 16px;
  text-align: center;
}

.viewer-not-found p + p {
  margin-top: 16px;
}

.viewer-not-found a {
  text-decoration: underline;
}
</style>
