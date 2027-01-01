<template>
  <div class="vintage-viewer-content">
    <p v-if="episode">
      <template v-for="(src, index) in episode.ImageUrl" :key="`${episode.Index}-${index}`">
        <img
          :sizes="`min(100vw, ${episode.ImageSize[index]?.[0]}px)`"
          :srcset="episode.ImageSrcSet[index]"
          :src="src"
          :alt="`${episode.Title} ${index + 1}`"
          :width="episode.ImageSize[index]?.[0]"
          :height="episode.ImageSize[index]?.[1]"
          decoding="async"
          loading="eager"
          @error="useOriginalImage"
        /><br v-if="index < episode.ImageUrl.length - 1" />
      </template>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import type { ViewerEpisode } from '../lib/mangaData';
import { saveLastRead, setEpisodeTitle } from '../lib/readingProgress';
import { useOriginalImage } from '../lib/viewerImage';
import { findEpisodeByPage, hasPageParam, readPageParamFromLocation } from '../lib/viewerPage';

const props = defineProps<{
  mangaEpisodes: ViewerEpisode[];
}>();

const pageParam = ref(readPageParamFromLocation());
const pages = computed(() => props.mangaEpisodes ?? []);
const episode = computed(() => findEpisodeByPage(pageParam.value, pages.value));

watch(
  episode,
  (current) => {
    if (!current) return;
    setEpisodeTitle(current);
    if (hasPageParam()) saveLastRead(current);
  },
  { immediate: true },
);

function syncPageParam() {
  pageParam.value = readPageParamFromLocation();
}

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
