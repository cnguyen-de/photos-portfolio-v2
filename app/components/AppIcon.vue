<script lang="ts">
const PATHS = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M5 5l14 14M19 5L5 19',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  back: 'M10 19l-7-7 7-7M3 12h18',
  plus: 'M12 5v14M5 12h14',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  check: 'M5 13l5 5 9-11',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  star: 'M12 4l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z',
  folder: 'M3 7h6l2 2h10v10H3zM12 12v5M9.5 14.500h5',
  images: 'M3 7h14v13H3zM7 7V4h14v13h-4M3 17l4-4 4 4 2-2 4 4',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  chart: 'M5 20v-7M12 20V5M19 20v-10',
  import: 'M12 3v10M8 9l4 4 4-4M4 14v6h16v-6',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16.500 16.500L21 21',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 4l13 8-13 8z',
} as const

export type IconName = keyof typeof PATHS
</script>

<script setup lang="ts">
defineProps<{ name: IconName }>()
</script>

<template>
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="name === 'more' ? 4 : 2"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="h-5 w-5 shrink-0"
  >
    <path :d="PATHS[name]" />
  </svg>
</template>
