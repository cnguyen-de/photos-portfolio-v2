<script setup lang="ts">
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()

const dialog = useTemplateRef('dialog')
const titleId = useId()

onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    class="text-ink bg-paper m-auto max-h-[94dvh] w-[min(44rem,calc(100%-1.5rem))] overflow-auto rounded-2xl p-4 shadow-2xl backdrop:bg-black/60 sm:p-6"
    @close="emit('close')"
    @click.self="emit('close')"
  >
    <div class="mb-4 flex items-start justify-between gap-4">
      <h2 :id="titleId" class="min-w-0 pt-2 text-xl font-semibold break-words">{{ title }}</h2>
      <button
        type="button"
        class="btn-icon shrink-0"
        :aria-label="$t('photo.close')"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </div>
    <slot />
  </dialog>
</template>
