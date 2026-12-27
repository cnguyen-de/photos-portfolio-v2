<script setup lang="ts">
import type { IconName } from './AppIcon.vue'

defineProps<{
  label: string
  icon: IconName
  /** Shown in place of the icon. */
  coverId?: string | null
  /** The photos are in this place already. */
  there?: boolean
}>()
</script>

<template>
  <button
    type="button"
    class="enabled:hover:bg-soft disabled:text-muted flex min-h-11 w-full items-center gap-4 rounded-xl p-2 text-left text-base font-semibold"
    :disabled="there"
  >
    <AlbumThumb :cover-id="coverId" :icon="icon" />
    <span class="min-w-0 break-words">
      {{ label }}
      <span v-if="there" class="block text-sm font-normal">{{ $t('admin.alreadyThere') }}</span>
    </span>
  </button>
</template>
