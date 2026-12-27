<script setup lang="ts">
import type { AlbumSummaryDto, CollectionDto, PhotoDto } from '#shared/types/api'
import type { Action } from '~/utils/action'

const { t } = useI18n()
useSeoMeta({ title: () => t('nav.homepage') })

const [
  { data, error, refresh },
  { data: albums, refresh: refreshAlbums },
  { data: favourites, refresh: refreshFavourites },
] = await Promise.all([
  useFetch<CollectionDto>('/api/collections/homepage', { deep: true }),
  useFetch<AlbumSummaryDto[]>('/api/albums'),
  useFetch<PhotoDto[]>('/api/favourites', { deep: true }),
])
const photos = computed(() => data.value?.photos ?? [])

// A photo can be a slide and a favourite. Both must be the same object, or a like shows only once.
const slides = computed(() =>
  photos.value.map((photo) => favourites.value?.find((item) => item.id === photo.id) ?? photo)
)
const viewable = computed(() => [...new Set([...slides.value, ...(favourites.value ?? [])])])

const newest = computed(() =>
  (albums.value ?? [])
    .filter((album) => album.photoCount > 0)
    .toSorted((a, b) => b.createdAt - a.createdAt)
    .slice(0, 4)
)

const { isAdmin, tools } = useAdminTools()
const editor = useCollectionEditor(data)
const route = useRoute()
const router = useRouter()
// the owner's own page links straight to the slideshow
const arranging = ref('slideshow' in route.query && tools.value)
onMounted(() => {
  if ('slideshow' in route.query) void router.replace({ query: {} })
})
watch(tools, (on) => {
  if (!on) arranging.value = false
})
// editing can change what the sections below the slideshow show
watch(arranging, (on) => {
  if (on) return
  editor.selected.value = []
  void Promise.all([refreshAlbums(), refreshFavourites()])
})
const creating = ref(false)
const adminActions = computed<Action[]>(() =>
  arranging.value
    ? [{ label: t('admin.done'), icon: 'check', run: () => (arranging.value = false) }]
    : [
        { label: t('admin.editSlideshow'), icon: 'edit', run: () => (arranging.value = true) },
        { label: t('album.newAlbum'), icon: 'plus', run: () => (creating.value = true) },
      ]
)
</script>

<template>
  <div>
    <div v-if="error" class="page flex flex-col items-center gap-4">
      <p role="alert">{{ $t('common.error') }}</p>
      <button type="button" class="btn btn-primary" @click="refresh()">
        {{ $t('album.retry') }}
      </button>
    </div>
    <section v-else-if="arranging" class="page">
      <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 class="page-title brush-line">{{ $t('admin.editSlideshow') }}</h1>
        <button type="button" class="btn btn-primary" @click="arranging = false">
          <AppIcon name="check" />
          {{ $t('admin.done') }}
        </button>
      </div>
      <PhotoGrid :photos="photos" editable />
      <PhotoLightbox :photos="photos" editable />
    </section>
    <template v-if="!arranging">
      <h1 class="sr-only">Bich Bui Photos</h1>
      <HeroSlideshow v-if="slides.length" :photos="slides" />
      <div v-else-if="!newest.length && !error" class="page">
        <EmptyCollection
          :text="$t('album.emptyGallery')"
          :add="tools ? () => (editor.dialog.value = { kind: 'choose' }) : undefined"
          :add-label="$t('album.addPhoto')"
        />
      </div>

      <section v-if="newest.length" class="page mt-14">
        <div class="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <h2 class="brush-line text-2xl sm:text-3xl">{{ $t('home.albums') }}</h2>
          <NuxtLink to="/albums" class="link text-base">{{ $t('home.allAlbums') }}</NuxtLink>
        </div>
        <div class="album-grid">
          <AlbumCard v-for="album of newest" :key="album.id" :album="album" />
        </div>
      </section>
      <section v-if="favourites?.length" class="page mt-14">
        <div class="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <h2 class="brush-line text-2xl sm:text-3xl">{{ $t('home.favourites') }}</h2>
          <NuxtLink to="/gallery" class="link text-base">{{ $t('nav.gallery') }}</NuxtLink>
        </div>
        <PhotoGrid :photos="favourites" />
      </section>
      <PhotoLightbox :photos="viewable" />
    </template>
    <template v-if="isAdmin">
      <LazyCollectionTools :actions="adminActions" :overview="!arranging" />
      <AlbumDialog
        v-if="creating"
        @saved="({ slug }) => navigateTo(`/albums/${slug}`)"
        @close="creating = false"
      />
    </template>
  </div>
</template>
