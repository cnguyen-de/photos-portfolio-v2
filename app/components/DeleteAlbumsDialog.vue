<script setup lang="ts">
const props = defineProps<{ albums: { id: string; title: string }[] }>()
const emit = defineEmits<{ deleted: []; close: [] }>()

const { t } = useI18n()
const { toast } = useToast()
const { run } = useAdminAction()
const lost = ref<number>()
const busy = ref(false)

// the list behind the dialog can change while it is open
const albums = [...props.albums]
const ids = albums.map((album) => album.id)
const post = <T>(url: string) => $fetch<T>(url, { method: 'POST', body: { ids } })

onMounted(async () => {
  const ok = await run(async () => {
    lost.value = (await post<{ photos: number }>('/api/admin/collections/delete-impact')).photos
  })
  if (!ok) emit('close')
})

async function confirm() {
  busy.value = true
  const ok = await run(() => post('/api/admin/collections/delete'))
  busy.value = false
  if (!ok) return emit('close')
  toast(t('album.albumDeleted', ids.length))
  emit('deleted')
}
</script>

<template>
  <ConfirmDialog
    :message="$t('album.confirmDeleteAlbums', ids.length)"
    :disabled="lost === undefined"
    :busy="busy"
    @confirm="confirm"
    @close="emit('close')"
  >
    <ul class="mb-3 max-h-40 overflow-auto text-base font-semibold">
      <li v-for="album of albums" :key="album.id" class="break-words">{{ album.title }}</li>
    </ul>
    <p class="mb-6 min-h-12 text-base" :class="{ 'text-bloom font-semibold': lost }" role="status">
      <template v-if="lost !== undefined">{{ $t('album.lostPhotos', lost) }}</template>
    </p>
  </ConfirmDialog>
</template>
