<script setup lang="ts">
import type { AlbumSummaryDto } from '#shared/types/api'
import type { Action } from '~/utils/action'

const { t } = useI18n()
useSeoMeta({ title: () => t('nav.album') })

const { data, error, refresh } = await useFetch<AlbumSummaryDto[]>('/api/albums')
const { isAdmin, tools } = useAdminTools()
const { run } = useAdminAction()
const { toast } = useToast()

const search = ref('')
const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()

const visible = computed(() =>
  (data.value ?? []).filter((album) => tools.value || album.photoCount > 0)
)
const albums = computed(() =>
  visible.value.filter((album) => plain(album.title).includes(plain(search.value.trim())))
)

const selected = ref<string[]>([])
const menu = ref<AlbumSummaryDto | null>(null)
const deleting = ref<string[] | null>(null)
const dialog = ref<'create' | 'import' | 'stats' | null>(null)

watch(tools, () => (selected.value = []))

function toggle(id: string) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((item) => item !== id)
    : [...selected.value, id]
}

async function remove(ids: string[]) {
  deleting.value = null
  const ok = await run(() =>
    $fetch('/api/admin/collections/delete', { method: 'POST', body: { ids } })
  )
  if (!ok) return
  toast(t('album.albumDeleted', ids.length))
  selected.value = []
  await refresh()
}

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
        { label: t('admin.stats'), icon: 'chart', run: () => (dialog.value = 'stats') },
        { label: t('admin.importOld'), icon: 'import', run: () => (dialog.value = 'import') },
      ]
)

const menuActions = computed<Action[]>(() => {
  const album = menu.value
  if (!album) return []
  return [
    {
      label: t('admin.details'),
      icon: 'edit',
      run: () => navigateTo({ path: `/albums/${album.id}`, query: { edit: '1' } }),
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
      <label v-if="visible.length > 6" class="relative w-full sm:w-64">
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
    <ul v-else class="album-grid">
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
        class="relative"
        :class="{ 'outline-ink outline-6 outline-offset-6': selected.includes(album.id) }"
      >
        <AlbumCard :album="album" />
        <template v-if="tools">
          <button
            type="button"
            class="absolute top-2 left-2 rounded-lg"
            :aria-pressed="selected.includes(album.id)"
            :aria-label="$t('album.select', { name: album.title })"
            @click="toggle(album.id)"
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

    <template v-if="isAdmin">
      <LazyAdminDock :actions="actions" :selected="selected.length" @clear="selected = []" />
      <ActionSheet v-if="menu" :title="menu.title" :actions="menuActions" @close="menu = null" />
      <ConfirmDialog
        v-if="deleting"
        :message="$t('album.confirmDeleteAlbums', deleting.length)"
        @confirm="remove(deleting)"
        @close="deleting = null"
      />
      <AlbumDialog
        v-if="dialog === 'create'"
        @saved="(album) => navigateTo(`/albums/${album.id}`)"
        @close="dialog = null"
      />
      <StatsDialog v-if="dialog === 'stats'" @close="dialog = null" />
      <BaseDialog v-if="dialog === 'import'" :title="$t('import.title')" @close="dialog = null">
        <ImportV1Panel @finished="refresh()" />
      </BaseDialog>
    </template>
  </div>
</template>
