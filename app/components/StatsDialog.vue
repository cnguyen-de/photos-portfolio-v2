<script setup lang="ts">
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <BaseDialog :title="$t('admin.stats')" @close="emit('close')">
    <StatsPanel />
  </BaseDialog>
</template>
