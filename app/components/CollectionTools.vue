<script setup lang="ts">
import type { Action } from '~/utils/action'

const props = defineProps<{
  actions?: Action[]
  /** Leaves out what changes the photos, for a page that shows more than them. */
  overview?: boolean
}>()

const { t } = useI18n()
const editor = injectCollectionEditor()!
const { selected, dialog, collection, ids } = editor
const placeName = usePlaceName()

const showStats = ref(false)
// new photos always start in an album; the homepage and gallery choose from those
const isAlbum = computed(() => collection.value?.kind === 'album')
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
      ...(isAlbum.value
        ? [
            {
              label: t('admin.toSection'),
              icon: 'section' as const,
              run: () => (dialog.value = { kind: 'toSection', ids: chosen }),
            },
          ]
        : []),
      {
        label: t('admin.showFirst'),
        icon: 'first',
        inMenu: isAlbum.value,
        run: () => editor.toFront(chosen),
      },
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
    ...(isAlbum.value
      ? [{ label: t('admin.addPhotos'), icon: 'plus' as const, run: () => editor.pickFiles() }]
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
    ...(isAlbum.value
      ? [
          {
            label: t('admin.newSection'),
            icon: 'section' as const,
            run: () => (dialog.value = { kind: 'newSection', ids: [] }),
          },
        ]
      : []),
    ...(props.actions ?? []),
    { label: t('admin.stats'), icon: 'chart', inMenu: true, run: () => (showStats.value = true) },
  ]
})

const { over } = useFileDrop((files) => {
  if (isAlbum.value) editor.addFiles(files)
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
      v-if="over"
      class="border-bloom bg-paper/90 pointer-events-none fixed inset-3 z-50 flex items-center justify-center rounded-3xl border-4 border-dashed p-6 text-center text-2xl font-semibold"
    >
      {{ isAlbum ? $t('admin.dropHere', { name }) : $t('admin.dropInAlbum') }}
    </div>

    <StatsDialog v-if="showStats" @close="showStats = false" />
    <template v-if="dialog">
      <PhotoChooser
        v-if="dialog.kind === 'choose'"
        :collection-id="collection?.id ?? ''"
        :section-id="dialog.sectionId"
        @added="onChosen"
        @close="dialog = null"
      />
      <PhotoSheet
        v-else-if="dialog.kind === 'photo'"
        :photo-id="dialog.ids[0]!"
        @close="dialog = null"
      />
      <PhotoTextDialog
        v-else-if="dialog.kind === 'describe'"
        :photo-id="dialog.ids[0]!"
        @close="dialog = null"
      />
      <AddToDialog v-else-if="dialog.kind === 'addTo'" :ids="dialog.ids" @close="dialog = null" />
      <ToSectionDialog
        v-else-if="dialog.kind === 'toSection'"
        :ids="dialog.ids"
        @close="dialog = null"
      />
      <SectionDialog
        v-else-if="dialog.kind === 'newSection'"
        :ids="dialog.ids"
        @close="dialog = null"
      />
      <RemovePhotosDialog
        v-else-if="dialog.kind === 'remove'"
        :ids="dialog.ids"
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
