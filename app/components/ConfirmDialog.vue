<script setup lang="ts">
defineProps<{ message: string; disabled?: boolean }>()
const emit = defineEmits<{ confirm: []; close: [] }>()
</script>

<template>
  <BaseDialog :title="message" @close="emit('close')">
    <slot />
    <div class="flex justify-end gap-2">
      <button type="button" class="btn btn-secondary" @click="emit('close')">
        {{ $t('common.cancel') }}
      </button>
      <button type="button" class="btn btn-danger" :disabled="disabled" @click="emit('confirm')">
        {{ $t('common.delete') }}
      </button>
    </div>
  </BaseDialog>
</template>
