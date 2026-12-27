<script setup lang="ts">
defineProps<{ checked: boolean }>()
</script>

<template>
  <span
    class="flex h-10 w-10 items-center justify-center rounded-lg"
    :class="checked ? 'bg-bloom text-paper' : 'bg-paper'"
    aria-hidden="true"
  >
    <AppIcon v-if="checked" name="check" />
    <span v-else class="border-ink h-5 w-5 rounded border-2" />
  </span>
</template>
