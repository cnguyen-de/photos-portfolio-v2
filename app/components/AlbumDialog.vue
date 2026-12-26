<script setup lang="ts">
import type { CollectionDto } from '#shared/types/api'

const props = defineProps<{
  album?: Pick<CollectionDto, 'id' | 'slug' | 'title' | 'description'>
}>()
const emit = defineEmits<{ close: []; saved: [slug: string] }>()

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
    let slug = props.album?.slug
    if (props.album) {
      await $fetch(`/api/admin/collections/${props.album.id}`, { method: 'PATCH', body })
    } else {
      const url = '/api/admin/collections'
      slug = (await $fetch<{ slug: string }>(url, { method: 'POST', body })).slug
    }
    emit('saved', slug!)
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
