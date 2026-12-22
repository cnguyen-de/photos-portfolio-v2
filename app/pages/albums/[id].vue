<script setup lang="ts">
import type { AlbumSummaryDto, CollectionDto } from '#shared/types/api'
import type { Action } from '~/utils/action'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { origin } = useRequestURL()

const id = String(route.params.id)
const { data, error, refresh } = await useFetch<CollectionDto>(
  `/api/collections/${encodeURIComponent(id)}`,
  { deep: true }
)

if (error.value?.statusCode === 404 || (data.value && data.value.kind !== 'album')) {
  throw createError({ statusCode: 404, statusMessage: 'Album not found', fatal: true })
}

const cover = computed(() => {
  const photos = data.value?.photos
  return photos?.find((photo) => photo.id === route.query.photo) ?? photos?.[0]
})

useSeoMeta({
  title: () => data.value?.title ?? t('nav.album'),
  ogTitle: () => data.value?.title ?? t('nav.album'),
  ogImage: () => (cover.value ? origin + mediaUrl(cover.value.id, 'md') : undefined),
})

const { data: albums } = await useFetch<AlbumSummaryDto[]>('/api/albums')
const next = computed(() => {
  const list = (albums.value ?? []).filter((album) => album.photoCount > 0 && album.id !== id)
  const all = albums.value ?? []
  const after = all.slice(all.findIndex((album) => album.id === id) + 1)
  return list.find((album) => after.includes(album)) ?? list[0]
})

const { isAdmin, tools } = useAdminTools()
const { run } = useAdminAction()
const { toast } = useToast()
const editor = useCollectionEditor(data)
const editing = ref(false)
const deleting = ref(false)

const adminActions = computed<Action[]>(() => [
  { label: t('admin.details'), icon: 'edit', run: () => (editing.value = true) },
  {
    label: t('admin.deleteAlbum'),
    icon: 'trash',
    danger: true,
    run: () => (deleting.value = true),
  },
])

onMounted(() => {
  if (!route.query.edit) return
  editing.value = tools.value
  router.replace({ query: {} })
})

async function onSaved() {
  editing.value = false
  if (await editor.reload()) toast(t('admin.saved'))
}

async function deleteAlbum() {
  deleting.value = false
  const ok = await run(() =>
    $fetch('/api/admin/collections/delete', { method: 'POST', body: { ids: [id] } })
  )
  if (!ok) return
  toast(t('album.albumDeleted', 1))
  await navigateTo('/albums')
}
</script>

<template>
  <div>
    <div class="page">
      <NuxtLink to="/albums" class="link mb-2">
        <AppIcon name="back" />
        {{ $t('nav.album') }}
      </NuxtLink>
      <div v-if="error" class="flex flex-col items-center gap-4">
        <p role="alert">{{ $t('common.error') }}</p>
        <button type="button" class="btn btn-primary" @click="refresh()">
          {{ $t('album.retry') }}
        </button>
      </div>
      <template v-else-if="data">
        <CollectionHeader :title="data.title" :text="data.description" :photos="data.photos">
          <button
            v-if="tools"
            type="button"
            class="btn-icon bg-soft"
            :aria-label="$t('admin.details')"
            @click="editing = true"
          >
            <AppIcon name="edit" />
          </button>
        </CollectionHeader>
        <EmptyCollection
          v-if="!data.photos.length"
          :text="$t('album.empty')"
          :add="tools ? editor.pickFiles : undefined"
        />
        <PhotoGrid v-else :photos="data.photos" editable />
        <PhotoLightbox :photos="data.photos" editable />
      </template>
    </div>
    <NuxtLink v-if="next" :to="`/albums/${next.id}`" class="group mt-16 block">
      <div class="page mb-6">
        <p class="text-muted text-lg">{{ $t('album.next') }}</p>
        <h2 class="mt-1 text-3xl break-words sm:text-4xl">
          <span class="group-hover:brush group-focus-visible:brush inline-block max-w-full">
            {{ next.title }}
          </span>
        </h2>
      </div>
      <div class="brush-photo h-[clamp(11rem,24vw,20rem)]">
        <img
          v-if="next.coverId"
          :src="mediaUrl(next.coverId, 'lg')"
          alt=""
          loading="lazy"
          class="h-full w-full object-cover"
          @contextmenu.prevent
        />
      </div>
    </NuxtLink>
    <template v-if="isAdmin && data">
      <LazyCollectionTools :actions="adminActions" />
      <AlbumDialog v-if="editing" :album="data" @saved="onSaved" @close="editing = false" />
      <ConfirmDialog
        v-if="deleting"
        :message="$t('album.confirmDeleteAlbums', 1)"
        @confirm="deleteAlbum"
        @close="deleting = false"
      />
    </template>
  </div>
</template>
