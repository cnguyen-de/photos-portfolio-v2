<script lang="ts">
const PATHS = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M5 5l14 14M19 5L5 19',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  first: 'M18 5l-7 7 7 7M6 5v14',
  last: 'M6 5l7 7-7 7M18 5v14',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
  back: 'M10 19l-7-7 7-7M3 12h18',
  plus: 'M12 5v14M5 12h14',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  check: 'M5 13l5 5 9-11',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  star: 'M12 4l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z',
  folder: 'M3 7h6l2 2h10v10H3zM12 12v5M9.5 14.500h5',
  section: 'M4 5h16M4 9h16v4H4zM4 17h16v3H4z',
  images: 'M3 7h14v13H3zM7 7V4h14v13h-4M3 17l4-4 4 4 2-2 4 4',
  share:
    'M20.500 5.500a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0zM8.500 12a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0zM20.500 18.500a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0zM8.200 10.800l7.600-4.100M8.200 13.200l7.600 4.100',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  chart: 'M5 20v-7M12 20V5M19 20v-10',
  sort: 'M4 6h12M4 12h8M4 18h5M18 9v10M15 16l3 3 3-3',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16.500 16.500L21 21',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 4l13 8-13 8z',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19',
  moon: 'M20 14.500A8.500 8.500 0 019.500 4 8.500 8.500 0 1020 14.500z',
  shuffle: 'M3 7h4l10 10h4M18 14l3 3-3 3M3 17h4l2.500-2.500M14.500 9.500L17 7h4M18 4l3 3-3 3',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  eye: 'M2 12s3.500-6.500 10-6.500S22 12 22 12s-3.500 6.500-10 6.500S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
  bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4',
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
