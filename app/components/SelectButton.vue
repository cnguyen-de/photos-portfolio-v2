<script setup lang="ts">
defineProps<{ name: string; checked: boolean }>()
/** `range` also selects everything in between. */
const emit = defineEmits<{ toggle: [range: boolean] }>()
</script>

<template>
  <button
    type="button"
    class="absolute top-2 left-2 rounded-lg"
    :aria-pressed="checked"
    :aria-label="$t('album.select', { name })"
    @click="emit('toggle', $event.shiftKey)"
  >
    <TileCheck :checked="checked" />
  </button>
</template>
