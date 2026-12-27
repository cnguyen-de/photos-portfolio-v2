<script setup lang="ts">
defineProps<{
  message: string
  disabled?: boolean
  /** It has been confirmed and is happening, so there is no way back. */
  busy?: boolean
  /** The word on the button, when it is not "Delete". */
  label?: string
  /** Nothing is lost for good, so the button does not warn. */
  harmless?: boolean
}>()
const emit = defineEmits<{ confirm: []; close: [] }>()
</script>

<template>
  <BaseDialog :title="message" :busy="busy" @close="emit('close')">
    <slot />
    <div class="flex flex-wrap justify-end gap-2">
      <button type="button" class="btn btn-secondary" :disabled="busy" @click="emit('close')">
        {{ $t('common.cancel') }}
      </button>
      <button
        type="button"
        class="btn"
        :class="harmless ? 'btn-primary' : 'btn-danger'"
        :disabled="disabled || busy"
        @click="emit('confirm')"
      >
        {{ busy ? $t('common.deleting') : (label ?? $t('common.delete')) }}
      </button>
    </div>
  </BaseDialog>
</template>
