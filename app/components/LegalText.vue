<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<template>
  <!-- Small on purpose: these pages have to exist, but few people come for them. -->
  <div class="page max-w-2xl! space-y-4 text-sm leading-relaxed [&_a]:underline">
    <h1 class="text-xl">{{ title }}</h1>
    <slot />
  </div>
</template>
