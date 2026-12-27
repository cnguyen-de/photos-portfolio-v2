<script setup lang="ts">
const props = defineProps<{ ids: string[] }>()
const emit = defineEmits<{ close: [] }>()

const editor = injectCollectionEditor()!
const { run } = useAdminAction()
const placeName = usePlaceName()
const name = computed(() => (editor.collection.value ? placeName(editor.collection.value) : ''))
/** How many of the photos are shown nowhere else, and would be gone. */
const lost = ref<number>()

onMounted(async () => {
  const url = `/api/admin/collections/${editor.collection.value?.id}/remove-impact`
  const ok = await run(async () => {
    const body = { ids: props.ids }
    lost.value = (await $fetch<{ photos: number }>(url, { method: 'POST', body })).photos
  })
  if (!ok) emit('close')
})
</script>

<template>
  <ConfirmDialog
    :message="$t('album.confirmRemovePhotos', { n: ids.length, name }, ids.length)"
    :label="$t(lost ? 'album.removeAndDelete' : 'album.photoDeleteAction')"
    :harmless="!lost"
    :disabled="lost === undefined"
    @confirm="editor.remove(ids)"
    @close="emit('close')"
  >
    <p class="mb-6 min-h-12 text-base" :class="{ 'text-bloom font-semibold': lost }" role="status">
      <template v-if="lost">{{ $t('album.lostPhotos', lost) }}</template>
      <template v-else-if="lost === 0">{{ $t('album.photosKept', ids.length) }}</template>
    </p>
  </ConfirmDialog>
</template>
