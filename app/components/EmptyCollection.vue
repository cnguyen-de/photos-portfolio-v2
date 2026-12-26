<script setup lang="ts">
defineProps<{ text: string; add?: () => void; addLabel?: string }>()
</script>

<template>
  <div class="border-line rounded-xl border-2 border-dashed px-4 py-16 text-center">
    <p class="text-lg">{{ text }}</p>
    <button v-if="add" type="button" class="btn btn-primary mt-6 text-base" @click="add">
      <AppIcon name="plus" />
      {{ addLabel ?? $t('admin.empty') }}
    </button>
  </div>
</template>
