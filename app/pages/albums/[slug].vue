<script setup lang="ts">
import type { AlbumSummaryDto, CollectionDto } from '#shared/types/api'
import type { Action } from '~/utils/action'

// Old links hold the id of the album. They lead to its readable address.
definePageMeta({
  middleware: async (to) => {
    const id = String(to.params.slug)
    if (!/^(album\d{13}|[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12})$/.test(id)) return
    const albums = await $fetch<AlbumSummaryDto[]>('/api/albums').catch(() => [])
    const slug = albums.find((album) => album.id === id)?.slug
    if (slug && slug !== id) {
      return navigateTo({ path: `/albums/${slug}`, query: to.query }, { replace: true })
    }
  },
})

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const slug = String(route.params.slug)
const { data, error, refresh } = await useFetch<CollectionDto>(
  `/api/collections/${encodeURIComponent(slug)}`,
  { deep: true }
)

if (error.value?.statusCode === 404 || (data.value && data.value.kind !== 'album')) {
  throw createError({ statusCode: 404, statusMessage: 'Album not found', fatal: true })
}

useSeoMeta({ title: () => data.value?.title ?? t('nav.album') })

const { data: albums } = await useFetch<AlbumSummaryDto[]>('/api/albums')
const next = computed(() => {
  const all = albums.value ?? []
  const list = all.filter((album) => album.photoCount > 0 && album.id !== data.value?.id)
  const after = all.slice(all.findIndex((album) => album.id === data.value?.id) + 1)
  return list.find((album) => after.includes(album)) ?? list[0]
})

const { isAdmin, tools } = useAdminTools()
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
    inMenu: true,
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
    <NuxtLink v-if="next" :to="`/albums/${next.slug}`" class="group mt-16 block">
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
          loading="lazy"
          @contextmenu.prevent
          :src="mediaUrl(next.coverId, 'lg')"
          alt=""
          class="h-full w-full object-cover"
        />
      </div>
    </NuxtLink>
    <template v-if="isAdmin && data">
      <LazyCollectionTools :actions="adminActions" />
      <AlbumDialog v-if="editing" :album="data" @saved="onSaved" @close="editing = false" />
      <DeleteAlbumsDialog
        v-if="deleting"
        :ids="[data.id]"
        @deleted="navigateTo('/albums')"
        @close="deleting = false"
      />
    </template>
  </div>
</template>
