<script setup lang="ts">
import type { AlbumSummaryDto } from '#shared/types/api'

defineProps<{ album: AlbumSummaryDto }>()
const cover = useTemplateRef('cover')
</script>

<template>
  <NuxtLink
    :to="`/albums/${album.slug}`"
    class="group block"
    draggable="false"
    @click="nameForMorph(cover)"
  >
    <div class="bg-soft aspect-4/3 overflow-hidden">
      <img
        v-if="album.coverId"
        ref="cover"
        :data-cover="album.coverId"
        loading="lazy"
        decoding="async"
        draggable="false"
        :src="mediaUrl(album.coverId, 'md')"
        alt=""
        class="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        @contextmenu.prevent
      />
    </div>
    <h3 class="mt-4 text-xl break-words">
      <span class="group-hover:brush group-focus-visible:brush inline-block max-w-full">
        {{ album.title }}
      </span>
    </h3>
    <p class="text-muted mt-1 text-base">
      <template v-if="album.photoCount">
        {{ album.photoCount }} {{ $t('album.photo', album.photoCount) }}
      </template>
      <!-- visitors never get to see this card -->
      <template v-else>{{ $t('admin.hiddenAlbum') }}</template>
    </p>
  </NuxtLink>
</template>
