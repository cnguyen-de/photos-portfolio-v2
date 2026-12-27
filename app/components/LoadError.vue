<script setup lang="ts">
const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="flex flex-col items-center gap-4">
    <p role="alert">{{ $t('common.error') }}</p>
    <button type="button" class="btn btn-primary" @click="emit('retry')">
      {{ $t('album.retry') }}
    </button>
  </div>
</template>
