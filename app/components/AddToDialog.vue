<script setup lang="ts">
import type { AlbumSummaryDto, CollectionKind } from '#shared/types/api'

const props = defineProps<{ ids: string[] }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const { toast } = useToast()
const { run } = useAdminAction()
const editor = injectCollectionEditor()!
const placeName = usePlaceName()
const albums = ref<AlbumSummaryDto[]>([])

const targets = computed(() => {
  const all: { id: string; kind: CollectionKind; title: string }[] = [
    { id: 'homepage', kind: 'homepage', title: '' },
    { id: 'gallery', kind: 'gallery', title: '' },
    ...albums.value.map(({ id, title }) => ({ id, kind: 'album' as const, title })),
  ]
  return all.filter((target) => target.id !== editor.collection.value?.id)
})

async function addTo(target: (typeof targets.value)[number]) {
  emit('close')
  const ok = await run(() =>
    $fetch(`/api/admin/collections/${target.id}/photos`, {
      method: 'POST',
      body: { ids: props.ids },
    })
  )
  if (!ok) return
  editor.selected.value = []
  toast(t('admin.addedTo', { name: placeName(target) }))
}

onMounted(() =>
  run(async () => {
    albums.value = await $fetch<AlbumSummaryDto[]>('/api/albums')
  })
)
</script>

<template>
  <BaseDialog :title="$t('admin.addTo')" @close="emit('close')">
    <ul class="grid gap-2 sm:grid-cols-2">
      <li v-for="target of targets" :key="target.id">
        <button
          type="button"
          class="hover:bg-soft flex min-h-11 w-full items-center gap-4 rounded-xl px-4 py-2 text-left text-base font-semibold"
          @click="addTo(target)"
        >
          <AppIcon :name="target.kind === 'album' ? 'folder' : 'images'" />
          <span class="min-w-0 break-words">{{ placeName(target) }}</span>
        </button>
      </li>
    </ul>
  </BaseDialog>
</template>
