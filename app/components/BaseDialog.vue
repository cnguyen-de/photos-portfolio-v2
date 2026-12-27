<script setup lang="ts">
const props = defineProps<{
  title: string
  /** Holds something that would be lost, so only its buttons close it. */
  locked?: boolean
  /** Something is being saved or deleted. Nothing closes it until that is done. */
  busy?: boolean
}>()
const emit = defineEmits<{ close: [] }>()

const dialog = useTemplateRef('dialog')
const titleId = useId()

// A mouse button released outside, after selecting text inside, also counts as a click there.
let pressedOutside = false

function onPress(event: PointerEvent) {
  pressedOutside = event.target === dialog.value
}

function onOutside() {
  if (pressedOutside && !props.locked && !props.busy) emit('close')
}

function onEscape(event: Event) {
  if (props.locked || props.busy) event.preventDefault()
}

onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    class="text-ink bg-paper m-auto max-h-[94dvh] w-[min(44rem,calc(100%-1.5rem))] overflow-auto rounded-2xl p-4 shadow-2xl backdrop:bg-black/60 sm:p-6"
    @close="emit('close')"
    @cancel="onEscape"
    @pointerdown="onPress"
    @click.self="onOutside"
  >
    <div class="mb-4 flex items-start justify-between gap-4">
      <h2 :id="titleId" class="min-w-0 pt-2 text-xl font-semibold break-words">{{ title }}</h2>
      <button
        type="button"
        class="btn-icon shrink-0"
        :aria-label="$t('photo.close')"
        :disabled="busy"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </div>
    <slot />
  </dialog>
</template>
