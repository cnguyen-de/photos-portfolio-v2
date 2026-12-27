<script setup lang="ts">
import type { CollectionDto } from '#shared/types/api'

const props = defineProps<{
  album?: Pick<CollectionDto, 'id' | 'slug' | 'title' | 'description'>
}>()
type Saved = Pick<CollectionDto, 'id' | 'slug' | 'title'>
const emit = defineEmits<{ close: []; saved: [album: Saved] }>()

const { run } = useAdminAction()
const title = ref(props.album?.title ?? '')
const description = ref(props.album?.description ?? '')
const changed = computed(
  () =>
    title.value !== (props.album?.title ?? '') ||
    description.value !== (props.album?.description ?? '')
)
const busy = ref(false)
const failed = ref(false)

async function save() {
  if (busy.value || !title.value.trim()) return
  busy.value = true
  failed.value = false
  const body = { title: title.value.trim(), description: description.value.trim() }
  failed.value = !(await run(async () => {
    if (props.album) {
      await $fetch(`/api/admin/collections/${props.album.id}`, { method: 'PATCH', body })
      emit('saved', { ...props.album, title: body.title })
    } else {
      emit('saved', await $fetch<Saved>('/api/admin/collections', { method: 'POST', body }))
    }
  }))
  busy.value = false
}
</script>

<template>
  <BaseDialog
    :title="$t(album ? 'admin.details' : 'album.newAlbum')"
    :locked="changed"
    :busy="busy"
    @close="emit('close')"
  >
    <form class="space-y-4" @submit.prevent="save">
      <label class="block font-semibold">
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
          v-model="description"
          :readonly="busy"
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
