<script setup lang="ts">
import type { PhotoDto } from '#shared/types/api'

defineProps<{ title: string; text?: string; photos: PhotoDto[] }>()
const open = useOpenPhoto()
</script>

<template>
  <div class="mb-6 grid items-end gap-x-16 gap-y-4 lg:grid-cols-[auto_minmax(0,1fr)]">
    <div class="flex min-w-0 flex-wrap items-center gap-4">
      <h1 class="page-title brush-line min-w-0">{{ title }}</h1>
      <slot />
    </div>
    <div v-if="photos[0]" class="flex flex-wrap items-center gap-x-6 gap-y-3 lg:justify-end">
      <span class="text-muted text-base">
        {{ photos.length }} {{ $t('album.photo', photos.length) }}
      </span>
      <button type="button" class="btn btn-primary text-base" @click="open(photos[0].id)">
        <AppIcon name="play" />
        {{ $t('photo.start') }}
      </button>
      <slot name="actions" />
    </div>
    <p
      v-if="text"
      class="max-w-prose text-lg leading-relaxed break-words whitespace-pre-wrap lg:col-span-2"
    >
      {{ text }}
    </p>
  </div>
</template>
