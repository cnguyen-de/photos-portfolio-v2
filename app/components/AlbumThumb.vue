<script setup lang="ts">
import type { IconName } from './AppIcon.vue'

defineProps<{ coverId?: string | null; icon?: IconName }>()
</script>

<template>
  <span class="bg-soft flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded">
    <img
      v-if="coverId"
      :src="mediaUrl(coverId, 'sm')"
      alt=""
      loading="lazy"
      class="h-full w-full object-cover"
    />
    <AppIcon v-else :name="icon ?? 'folder'" />
  </span>
</template>
