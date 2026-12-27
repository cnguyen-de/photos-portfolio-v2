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
const creating = ref(false)

interface Target {
  id: string
  kind: CollectionKind
  title: string
  slug?: string
  coverId?: string | null
}

const targets = computed(() => {
  const all: Target[] = [
    { id: 'homepage', kind: 'homepage', title: '' },
    { id: 'gallery', kind: 'gallery', title: '' },
    ...albums.value.map((album) => ({ ...album, kind: 'album' as const })),
  ]
  return all.filter((target) => target.id !== editor.collection.value?.id)
})

/** The addresses of the albums that hold all of the photos already. */
const complete = computed(() => {
  const photos = editor.collection.value?.photos.filter((photo) => props.ids.includes(photo.id))
  const [first = [], ...others] = (photos ?? []).map(({ albums }) => albums.map(({ slug }) => slug))
  return first.filter((slug) => others.every((slugs) => slugs.includes(slug)))
})
const isThere = ({ slug }: Target) => !!slug && complete.value.includes(slug)

async function addTo(target: Target) {
  emit('close')
  const ok = await run(() =>
    $fetch(`/api/admin/collections/${target.id}/photos`, {
      method: 'POST',
      body: { ids: props.ids },
    })
  )
  if (!ok) return
  editor.selected.value = []
  const to = { homepage: '/', gallery: '/gallery', album: `/albums/${target.slug}` }[target.kind]
  toast(t('admin.addedTo', { name: placeName(target) }), { to, label: t('admin.look') })
  await editor.reload()
}

onMounted(() =>
  run(async () => {
    albums.value = await $fetch<AlbumSummaryDto[]>('/api/albums')
  })
)

const row =
  'enabled:hover:bg-soft flex min-h-11 w-full items-center gap-4 rounded-xl p-2 text-left text-base font-semibold disabled:text-muted'
</script>

<template>
  <AlbumDialog
    v-if="creating"
    @saved="(album) => addTo({ ...album, kind: 'album' })"
    @close="emit('close')"
  />
  <BaseDialog v-else :title="$t('admin.addTo')" @close="emit('close')">
    <ul class="grid gap-1 sm:grid-cols-2">
      <li>
        <button type="button" :class="row" @click="creating = true">
          <AlbumThumb icon="plus" />
          {{ $t('album.newAlbum') }}
        </button>
      </li>
      <li v-for="target of targets" :key="target.id">
        <button type="button" :class="row" :disabled="isThere(target)" @click="addTo(target)">
          <AlbumThumb
            :cover-id="target.coverId"
            :icon="target.kind === 'album' ? 'folder' : 'images'"
          />
          <span class="min-w-0 break-words">
            {{ placeName(target) }}
            <span v-if="isThere(target)" class="block text-sm font-normal">
              {{ $t('admin.alreadyThere') }}
            </span>
          </span>
        </button>
      </li>
    </ul>
  </BaseDialog>
</template>
