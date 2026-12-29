<template>
  <component :is="viewers[mode]" v-if="mode === currentMode" :mangaEpisodes="mangaEpisodes" />
</template>

<script setup lang="ts">
// 表示中のモードのビューアーだけをマウントし、隠れている側が画像を読み込まないようにする
import { onMounted, onUnmounted, ref } from 'vue';
import type { ViewerEpisode } from '../lib/mangaData';
import ViewerContent from './ViewerContent.vue';
import VintageViewerContent from './VintageViewerContent.vue';

defineProps<{
  mode: 'modern' | 'vintage';
  mangaEpisodes: ViewerEpisode[];
}>();

const viewers = { modern: ViewerContent, vintage: VintageViewerContent };

function readMode() {
  return document.documentElement.getAttribute('data-vintage') === 'true' ? 'vintage' : 'modern';
}

const currentMode = ref<'modern' | 'vintage'>(readMode());
const observer = new MutationObserver(() => {
  currentMode.value = readMode();
});

onMounted(() => {
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-vintage'] });
});
onUnmounted(() => observer.disconnect());
</script>
