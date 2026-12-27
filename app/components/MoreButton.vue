<script setup lang="ts">
defineProps<{ name: string }>()
</script>

<template>
  <button type="button" class="btn-icon" :aria-label="$t('admin.actionsFor', { name })">
    <AppIcon name="more" />
  </button>
</template>
