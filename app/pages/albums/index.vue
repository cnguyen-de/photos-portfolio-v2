<script setup lang="ts">
import type { AlbumSummaryDto, CollectionDto } from '#shared/types/api'
import type { Action } from '~/utils/action'

const { t, locale } = useI18n()
useSeoMeta({ title: () => t('nav.album') })

const { data, error, refresh } = await useFetch<AlbumSummaryDto[]>('/api/albums')
const { isAdmin, tools } = useAdminTools()

const search = ref('')
const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()

const visible = computed(() =>
  (data.value ?? []).filter((album) => tools.value || album.photoCount > 0)
)
// kept while the visitor looks around, so the way back from an album leads to the same list
const sort = useState<AlbumSort>('album-sort', () => 'own')
const albums = computed(() =>
  sortAlbums(visible.value, sort.value, locale.value).filter((album) =>
    plain(album.title).includes(plain(search.value.trim()))
  )
)

const { moveTo, reload } = useAlbumOrder(data)
const place = (id: string) => data.value?.findIndex((album) => album.id === id) ?? -1
// with only some albums on screen, or in another order, "earlier" and "later" have no clear meaning
const sortable = computed(
  () => tools.value && !search.value && sort.value === 'own' && albums.value.length > 1
)
const { tile, tileClass } = useDragOrder(
  computed(() => albums.value.map((album) => album.id)),
  (id, onto) => moveTo(id, place(onto))
)

const { selected, toggle } = useSelection(computed(() => albums.value.map((album) => album.id)))
const menu = ref<AlbumSummaryDto | null>(null)
const deleting = ref<string[] | null>(null)
const editing = ref<CollectionDto | null>(null)
const dialog = ref<'create' | 'stats' | null>(null)

// nothing may stay selected that is no longer on screen
watch([tools, search], () => (selected.value = []))

/** Once something is selected, the whole tile selects instead of opening the album. */
function onTile(event: MouseEvent, id: string) {
  if (!selected.value.length || (event.target as Element).closest('button')) return
  event.preventDefault()
  event.stopPropagation()
  toggle(id, event.shiftKey)
}

const { run } = useAdminAction()
const { toast } = useToast()

/** The list knows no texts, so they are fetched first. */
const edit = (id: string) =>
  run(async () => (editing.value = await $fetch<CollectionDto>(`/api/collections/${id}`)))

async function onEdited() {
  editing.value = null
  await reload()
  toast(t('admin.saved'))
}

async function onDeleted() {
  deleting.value = null
  selected.value = []
  await reload()
}

const { add, finished } = useUploads()
const albumAt = (element: Element | null) =>
  element?.closest<HTMLElement>('[data-album]')?.dataset.album
const { over } = useFileDrop((files, onto) => {
  const id = albumAt(onto)
  if (id) add(id, files)
  else toast(t('admin.dropOnAlbum'))
})
const dropAlbum = computed(() => albumAt(over.value))
// the new photos change the cover and the number below it
watch(finished, reload, { deep: true })

const actions = computed<Action[]>(() =>
  selected.value.length
    ? [
        {
          label: t('album.albumDeleteAction'),
          icon: 'trash',
          danger: true,
          run: () => (deleting.value = [...selected.value]),
        },
      ]
    : [
        { label: t('album.newAlbum'), icon: 'plus', run: () => (dialog.value = 'create') },
        {
          label: t('admin.stats'),
          icon: 'chart',
          inMenu: true,
          run: () => (dialog.value = 'stats'),
        },
      ]
)

const menuActions = computed<Action[]>(() => {
  const album = menu.value
  if (!album) return []
  const at = place(album.id)
  const moves: Action[] = []
  if (sortable.value) {
    const isLast = at === (data.value?.length ?? 0) - 1
    moves.push(
      {
        label: t('admin.earlier'),
        icon: 'left',
        stay: true,
        disabled: at === 0,
        run: () => moveTo(album.id, at - 1),
      },
      {
        label: t('admin.later'),
        icon: 'right',
        stay: true,
        disabled: isLast,
        run: () => moveTo(album.id, at + 1),
      },
      {
        label: t('admin.showFirst'),
        icon: 'star',
        disabled: at === 0,
        run: () => moveTo(album.id, 0),
      }
    )
  }
  return [
    ...moves,
    {
      label: t('admin.details'),
      icon: 'edit',
      run: () => edit(album.id),
    },
    {
      label: t('admin.deleteAlbum'),
      icon: 'trash',
      danger: true,
      run: () => (deleting.value = [album.id]),
    },
  ]
})
</script>

<template>
  <div class="page">
    <div class="mb-6 flex flex-wrap items-end justify-between gap-6">
      <h1 class="page-title brush-line">{{ $t('nav.album') }}</h1>
      <div class="flex w-full flex-wrap gap-3 sm:w-auto">
        <label v-if="visible.length > 1" class="relative grow">
          <span class="sr-only">{{ $t('album.sort') }}</span>
          <AppIcon name="sort" class="pointer-events-none absolute top-2.5 left-3.5" />
          <select v-model="sort" class="field h-full min-h-10 appearance-none px-11!">
            <option v-for="item of ALBUM_SORTS" :key="item" :value="item">
              {{ $t(`sort.${item}`) }}
            </option>
          </select>
          <AppIcon name="down" class="pointer-events-none absolute top-3 right-3.5 h-4! w-4!" />
        </label>
        <label v-if="visible.length > 6 || search" class="relative min-w-48 grow sm:w-64">
          <span class="sr-only">{{ $t('album.search') }}</span>
          <AppIcon name="search" class="absolute top-2.5 left-3.5" />
          <input
            v-model="search"
            type="search"
            :placeholder="$t('album.search')"
            class="field placeholder:text-muted pl-11!"
          />
        </label>
      </div>
    </div>
    <div v-if="error" class="flex flex-col items-center gap-4 pt-16">
      <p role="alert">{{ $t('common.error') }}</p>
      <button type="button" class="btn btn-primary" @click="refresh()">
        {{ $t('album.retry') }}
      </button>
    </div>
    <p v-else-if="!albums.length && search" class="py-16 text-center text-lg">
      {{ $t('album.noMatch') }}
    </p>
    <p v-else-if="!albums.length && !tools" class="py-16 text-center text-lg">
      {{ $t('album.none') }}
    </p>
    <p v-if="sortable" class="text-muted mb-4 text-base pointer-coarse:hidden">
      {{ $t('admin.dragAlbumsHint') }}
    </p>
    <p v-else-if="tools && sort !== 'own'" class="text-muted mb-4 text-base">
      {{ $t('admin.sortHint') }}
    </p>
    <ul v-if="!error && (albums.length || (tools && !search))" class="album-grid">
      <li v-if="tools && !search">
        <button
          type="button"
          class="border-line hover:border-ink hover:bg-soft flex aspect-4/3 w-full flex-col items-center justify-center gap-3 border-2 border-dashed text-xl font-semibold"
          @click="dialog = 'create'"
        >
          <AppIcon name="plus" class="h-7! w-7!" />
          {{ $t('album.newAlbum') }}
        </button>
      </li>
      <li
        v-for="album of albums"
        :key="album.id"
        :data-album="album.id"
        class="relative"
        :class="[
          { 'outline-bloom outline-4 outline-offset-6': selected.includes(album.id) },
          tileClass(album.id),
          { 'outline-bloom outline-4 outline-offset-6 outline-dashed': dropAlbum === album.id },
        ]"
        v-bind="sortable ? tile(album.id) : {}"
        @click.capture="onTile($event, album.id)"
      >
        <AlbumCard :album="album" />
        <template v-if="tools">
          <button
            type="button"
            class="absolute top-2 left-2 rounded-lg"
            :aria-pressed="selected.includes(album.id)"
            :aria-label="$t('album.select', { name: album.title })"
            @click="toggle(album.id, $event.shiftKey)"
          >
            <TileCheck :checked="selected.includes(album.id)" />
          </button>
          <button
            type="button"
            class="btn-icon absolute top-2 right-2 shadow"
            :aria-label="$t('admin.albumActions', { name: album.title })"
            @click="menu = album"
          >
            <AppIcon name="more" />
          </button>
        </template>
      </li>
    </ul>

    <p
      v-if="over"
      class="bg-ink text-paper pointer-events-none fixed inset-x-3 top-20 z-40 mx-auto w-fit rounded-2xl px-6 py-4 font-semibold shadow-xl"
    >
      {{ $t('admin.dropOnAlbum') }}
    </p>
    <template v-if="isAdmin">
      <LazyAdminDock :actions="actions" :selected="selected.length" @clear="selected = []" />
      <ActionSheet v-if="menu" :title="menu.title" :actions="menuActions" @close="menu = null">
        <p v-if="sortable" class="text-muted mb-3" role="status">
          {{ $t('admin.position', { n: place(menu.id) + 1, total: data?.length }) }}
        </p>
      </ActionSheet>
      <DeleteAlbumsDialog
        v-if="deleting"
        :albums="(data ?? []).filter((album) => deleting?.includes(album.id))"
        @deleted="onDeleted"
        @close="deleting = null"
      />
      <AlbumDialog
        v-if="dialog === 'create'"
        @saved="({ slug }) => navigateTo(`/albums/${slug}`)"
        @close="dialog = null"
      />
      <AlbumDialog v-if="editing" :album="editing" @saved="onEdited" @close="editing = null" />
      <StatsDialog v-if="dialog === 'stats'" @close="dialog = null" />
    </template>
  </div>
</template>
