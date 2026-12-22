<script setup lang="ts">
const props = defineProps<{ album?: { id: string; title: string; description: string } }>()
const emit = defineEmits<{
  close: []
  saved: [album: { id: string; title: string; description: string }]
}>()

const { run } = useAdminAction()
const title = ref(props.album?.title ?? '')
const description = ref(props.album?.description ?? '')
const busy = ref(false)
const failed = ref(false)

async function save() {
  if (busy.value || !title.value.trim()) return
  busy.value = true
  failed.value = false
  const body = { title: title.value.trim(), description: description.value.trim() }
  failed.value = !(await run(async () => {
    let id = props.album?.id
    if (id) await $fetch(`/api/admin/collections/${id}`, { method: 'PATCH', body })
    else {
      const created = await $fetch<{ id: string }>('/api/admin/collections', {
        method: 'POST',
        body,
      })
      id = created.id
    }
    emit('saved', { id, ...body })
  }))
  busy.value = false
}
</script>

<template>
  <BaseDialog :title="$t(album ? 'admin.details' : 'album.newAlbum')" @close="emit('close')">
    <form class="space-y-4" @submit.prevent="save">
      <label class="block font-semibold">
        {{ $t('admin.titleLabel') }}
        <input v-model="title" maxlength="200" required autofocus class="field mt-1 font-normal" />
      </label>
      <label class="block font-semibold">
        {{ $t('admin.textLabel') }}
        <textarea v-model="description" maxlength="5000" rows="4" class="field mt-1 font-normal" />
      </label>
      <p v-if="failed" role="alert" class="text-bloom font-semibold">{{ $t('common.error') }}</p>
      <div class="flex flex-wrap justify-end gap-2">
        <button type="button" class="btn btn-secondary" @click="emit('close')">
          {{ $t('common.cancel') }}
        </button>
        <button type="submit" :disabled="busy" class="btn btn-primary">
          {{ $t('common.save') }}
        </button>
      </div>
    </form>
  </BaseDialog>
</template>
