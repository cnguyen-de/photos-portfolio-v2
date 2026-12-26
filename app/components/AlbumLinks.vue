<script setup lang="ts">
import type { PhotoDto } from '#shared/types/api'

defineProps<{ albums: PhotoDto['albums'] }>()
</script>

<template>
  <span class="flex h-10 gap-x-4">
    <NuxtLink
      v-for="album of albums"
      :key="album.slug"
      :to="`/albums/${album.slug}`"
      class="min-w-10 truncate text-base leading-10 font-semibold underline decoration-1 underline-offset-4 hover:decoration-2"
    >
      {{ album.title }}
    </NuxtLink>
  </span>
</template>
