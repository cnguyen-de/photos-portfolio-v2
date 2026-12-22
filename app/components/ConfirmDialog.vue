<script setup lang="ts">
defineProps<{ message: string }>()
const emit = defineEmits<{ confirm: []; close: [] }>()
</script>

<template>
  <BaseDialog :title="message" @close="emit('close')">
    <div class="flex justify-end gap-2">
      <button type="button" class="btn btn-secondary" @click="emit('close')">
        {{ $t('common.cancel') }}
      </button>
      <button type="button" class="btn btn-danger" @click="emit('confirm')">
        {{ $t('common.delete') }}
      </button>
    </div>
  </BaseDialog>
</template>
