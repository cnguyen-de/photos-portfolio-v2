<script setup lang="ts">
import type { AlbumSummaryDto } from '#shared/types/api'

defineProps<{ album: AlbumSummaryDto }>()
const cover = useTemplateRef<{ $el: HTMLElement }>('cover')
</script>

<template>
  <NuxtLink
    :to="`/albums/${album.slug}`"
    class="group block"
    draggable="false"
    @click="nameForMorph(cover?.$el)"
  >
    <div class="bg-soft aspect-4/3 overflow-hidden">
      <BlurImage
        v-if="album.coverId"
        ref="cover"
        :data-cover="album.coverId"
        :preview="album.coverPreview"
        :src="mediaUrl(album.coverId, 'md')"
        alt=""
        class="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
      />
    </div>
    <h3 class="mt-4 text-xl break-words">
      <span class="group-hover:brush group-focus-visible:brush inline-block max-w-full">
        {{ album.title }}
      </span>
    </h3>
    <p class="text-muted mt-1 text-base">
      {{ album.photoCount }} {{ $t('album.photo', album.photoCount) }}
    </p>
  </NuxtLink>
</template>
