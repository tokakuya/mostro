<template>
  <div ref="root">
    <component :is="viewer" v-if="active" :manga-episodes="episodes" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue';
import type { ViewerEpisode } from '../lib/mangaData';
import ViewerContent from './ViewerContent.vue';
import VintageViewerContent from './VintageViewerContent.vue';

/**
 * レイアウトは PC / モバイル / ビンテージの3つを同時に出力して CSS で切り替えるため、
 * ビューアーも複数置かれる。実際に表示されているものだけを動かす。
 */
const props = defineProps<{ variant: 'modern' | 'vintage' }>();

const viewer = computed(() => (props.variant === 'vintage' ? VintageViewerContent : ViewerContent));
const root = ref<HTMLElement>();
const active = ref(false);
const episodes = shallowRef<ViewerEpisode[]>([]);
let observer: ResizeObserver | undefined;

function updateActive() {
  // display: none の間は幅が 0 になる（表示中は親が全幅を確保している前提）
  const visible = (root.value?.offsetWidth ?? 0) > 0;
  if (visible && episodes.value.length === 0) {
    episodes.value = JSON.parse(document.getElementById('manga-data')?.textContent || '[]');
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
