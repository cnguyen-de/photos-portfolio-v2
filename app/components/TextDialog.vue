<script setup lang="ts">
const props = defineProps<{
  heading: string
  /** Leave it out for something that only has a text. */
  title?: string
  text: string
  /** Runs while the dialog is locked. If it fails, the dialog stays open with what was typed. */
  save: (body: { title: string; description: string }) => Promise<unknown>
}>()
const emit = defineEmits<{ close: [] }>()

const { run } = useAdminAction()
const hasTitle = props.title !== undefined
const title = ref(props.title ?? '')
const text = ref(props.text)
const changed = computed(() => title.value !== (props.title ?? '') || text.value !== props.text)
const busy = ref(false)
const failed = ref(false)

async function submit() {
  if (busy.value || (hasTitle && !title.value.trim())) return
  busy.value = true
  failed.value = false
  const body = { title: title.value.trim(), description: text.value.trim() }
  failed.value = !(await run(() => props.save(body)))
  busy.value = false
}
</script>

<template>
  <BaseDialog :title="heading" :locked="changed" :busy="busy" @close="emit('close')">
    <form class="space-y-4" @submit.prevent="submit">
      <slot />
      <label v-if="hasTitle" class="block font-semibold">
        {{ $t('admin.titleLabel') }}
        <input
          v-model="title"
          :readonly="busy"
          maxlength="200"
          required
          autofocus
          class="field mt-1 font-normal"
        />
      </label>
      <label class="block font-semibold">
        {{ $t('admin.textLabel') }}
        <textarea
          v-model="text"
          :readonly="busy"
          :autofocus="!hasTitle"
          maxlength="5000"
          rows="4"
          class="field mt-1 font-normal"
        />
      </label>
      <p v-if="failed" role="alert" class="text-bloom font-semibold">{{ $t('common.error') }}</p>
      <div class="flex flex-wrap justify-end gap-2">
        <button type="button" class="btn btn-secondary" :disabled="busy" @click="emit('close')">
          {{ $t('common.cancel') }}
        </button>
        <button type="submit" :disabled="busy" class="btn btn-primary">
          {{ $t(busy ? 'common.saving' : 'common.save') }}
        </button>
      </div>
    </form>
  </BaseDialog>
</template>
