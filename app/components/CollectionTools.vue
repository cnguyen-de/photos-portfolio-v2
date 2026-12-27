<script setup lang="ts">
import type { Action } from '~/utils/action'

const props = defineProps<{
  actions?: Action[]
  /** Leaves out what changes the photos, for a page that shows more than them. */
  overview?: boolean
}>()

const { t } = useI18n()
const { tools } = useAdminTools()
const editor = injectCollectionEditor()!
const { selected, dialog, collection, ids } = editor
const placeName = usePlaceName()

const dropping = ref(false)
const showStats = ref(false)
// new photos always start in an album; the homepage and gallery choose from those
const uploads = computed(() => collection.value?.kind === 'album')
const name = computed(() => (collection.value ? placeName(collection.value) : ''))

const actions = computed<Action[]>(() => {
  const chosen = [...selected.value]
  if (chosen.length) {
    return [
      {
        label: t('admin.addTo'),
        icon: 'folder',
        run: () => (dialog.value = { kind: 'addTo', ids: chosen }),
      },
      { label: t('admin.showFirst'), icon: 'star', run: () => editor.toFront(chosen) },
      {
        label: t('admin.selectAll'),
        icon: 'check',
        run: () => (selected.value = [...ids.value]),
      },
      {
        label: t('album.photoDeleteAction'),
        icon: 'trash',
        danger: true,
        run: () => (dialog.value = { kind: 'remove', ids: chosen }),
      },
    ]
  }
  return [
    ...(uploads.value
      ? [{ label: t('admin.addPhotos'), icon: 'plus' as const, run: editor.pickFiles }]
      : []),
    ...(props.overview
      ? []
      : [
          {
            label: t('album.addPhoto'),
            icon: 'images' as const,
            run: () => (dialog.value = { kind: 'choose' }),
          },
        ]),
    ...(props.actions ?? []),
    { label: t('admin.stats'), icon: 'chart', inMenu: true, run: () => (showStats.value = true) },
  ]
})

const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false

function onDragOver(event: DragEvent) {
  if (!tools.value || !hasFiles(event)) return
  event.preventDefault()
  dropping.value = true
}

function onDragLeave(event: DragEvent) {
  if (!event.relatedTarget) dropping.value = false
}

function onDrop(event: DragEvent) {
  dropping.value = false
  if (!tools.value || !hasFiles(event)) return
  event.preventDefault()
  if (uploads.value) editor.addFiles([...(event.dataTransfer?.files ?? [])])
}

onMounted(() => {
  window.addEventListener('dragover', onDragOver)
  window.addEventListener('dragleave', onDragLeave)
  window.addEventListener('drop', onDrop)
})
onBeforeUnmount(() => {
  window.removeEventListener('dragover', onDragOver)
  window.removeEventListener('dragleave', onDragLeave)
  window.removeEventListener('drop', onDrop)
})

async function onChosen() {
  dialog.value = null
  await editor.reload()
}
</script>

<template>
  <div>
    <AdminDock :actions="actions" :selected="selected.length" @clear="selected = []" />

    <div
      v-if="dropping"
      class="border-bloom bg-paper/90 pointer-events-none fixed inset-3 z-50 flex items-center justify-center rounded-3xl border-4 border-dashed p-6 text-center text-2xl font-semibold"
    >
      {{ uploads ? $t('admin.dropHere', { name }) : $t('admin.dropInAlbum') }}
    </div>

    <StatsDialog v-if="showStats" @close="showStats = false" />
    <template v-if="dialog">
      <PhotoChooser
        v-if="dialog.kind === 'choose'"
        :collection-id="collection?.id ?? ''"
        @added="onChosen"
        @close="dialog = null"
      />
      <PhotoSheet
        v-else-if="dialog.kind === 'photo'"
        :photo-id="dialog.ids[0]!"
        @close="dialog = null"
      />
      <AddToDialog v-else-if="dialog.kind === 'addTo'" :ids="dialog.ids" @close="dialog = null" />
      <ConfirmDialog
        v-else-if="dialog.kind === 'remove'"
        :message="$t('album.confirmDeletePhotos', dialog.ids.length)"
        @confirm="editor.remove(dialog.ids)"
        @close="dialog = null"
      />
      <ConfirmDialog
        v-else
        :message="$t('admin.confirmDeleteAll', dialog.ids.length)"
        @confirm="editor.deleteAll(dialog.ids)"
        @close="dialog = null"
      />
    </template>
  </div>
</template>
