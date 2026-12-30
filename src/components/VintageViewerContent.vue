<template>
  <div v-if="isVintage" class="vintage-viewer-content">
    <p v-if="episode">
      <template v-for="(src, index) in episode.ImageUrl" :key="`${episode.Index}-${index}`">
        <img
          :src="src"
          :alt="`${episode.Title} ${index + 1}`"
          decoding="async"
          loading="eager"
        /><br v-if="index < episode.ImageUrl.length - 1" />
      </template>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import type { MangaEpisode } from '../lib/mangaData';
import { formatEpisodeLabel } from '../lib/episodeLabel';
import { saveLastRead } from '../lib/readingProgress';
import { useVintageMode } from '../lib/useVintageMode';
import { findEpisodeByPage, readPageParamFromLocation } from '../lib/viewerPage';

const props = defineProps<{
  mangaEpisodes: MangaEpisode[];
}>();

const isVintage = useVintageMode();
const pageParam = ref(readPageParamFromLocation());
const pages = computed(() => props.mangaEpisodes ?? []);
const episode = computed(() => findEpisodeByPage(pageParam.value, pages.value));

function syncPageParam() {
  pageParam.value = readPageParamFromLocation();
}

// 通常モードで読み進めてから切り替えたときも、同じ話を表示する
watch(isVintage, syncPageParam);

watch(
  [isVintage, episode],
  () => {
    if (!isVintage.value || !episode.value) return;
    const label = formatEpisodeLabel(episode.value, { includeTitle: true });
    document.title = `${label} | 桃色CODE`;
    saveLastRead(episode.value, label);
  },
  { immediate: true },
);

onMounted(() => {
  window.addEventListener('popstate', syncPageParam);
});

onUnmounted(() => {
  window.removeEventListener('popstate', syncPageParam);
});

defineOptions({
  name: 'VintageViewerContent',
});
</script>

<style scoped>
.vintage-viewer-content {
  padding: 0;
}

.vintage-viewer-content p {
  margin: 0;
}

.vintage-viewer-content img {
  width: auto;
  max-width: 100%;
  height: auto;
  vertical-align: bottom;
}
</style>
