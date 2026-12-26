<script setup lang="ts">
import type { PhotoDto } from '#shared/types/api'

defineProps<{ photo: PhotoDto; sizes: string; alt: string }>()
</script>

<template>
  <BlurImage
    :preview="photo.preview"
    :src="mediaUrl(photo.id, 'md')"
    :srcset="mediaSrcset(photo)"
    :sizes="sizes"
    :alt="alt"
    :width="photo.width"
    :height="photo.height"
  />
</template>
