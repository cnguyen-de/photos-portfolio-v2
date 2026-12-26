<script setup lang="ts">
const props = defineProps<{ preview?: string | null }>()

const loaded = ref(false)
const placeholder = computed(() =>
  props.preview && !loaded.value ? { background: previewBackground(props.preview) } : undefined
)
</script>

<template>
  <img
    loading="lazy"
    decoding="async"
    draggable="false"
    class="bg-soft"
    :style="placeholder"
    @load="loaded = true"
    @contextmenu.prevent
  />
</template>
