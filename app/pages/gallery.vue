<script setup lang="ts">
import type { CollectionDto, PhotoDto } from '#shared/types/api'

const { t } = useI18n()
const route = useRoute()
useSeoMeta({ title: () => t('nav.gallery') })

const { isAdmin, tools } = useAdminTools()
const { run } = useAdminAction()

// Kept while the visitor looks around, so the way back from an album leads to the same photos.
const random = useState<PhotoDto[]>('random-photos', () => [])
const linked = String(route.query.photo ?? '')

const fetchRandom = (include?: string) => $fetch<PhotoDto[]>('/api/random', { query: { include } })

const [{ data, error, refresh }] = await Promise.all([
  useFetch<CollectionDto>('/api/collections/gallery', { deep: true }),
  (async () => {
    const known = random.value.some((photo) => photo.id === linked)
    // an admin may have deleted or moved some of them since
    if (random.value.length && !tools.value && (!linked || known)) return
    random.value = await fetchRandom(linked).catch(() => [])
  })(),
])

const editor = useCollectionEditor(data)
const chosen = computed(() => data.value?.photos ?? [])
// one that was just added to the gallery must not show twice
const others = computed(() =>
  random.value.filter((photo) => !chosen.value.some((item) => item.id === photo.id))
)
const all = computed(() => [...chosen.value, ...others.value])

const heading = useTemplateRef('heading')
async function shuffle() {
  if (!(await run(async () => (random.value = await fetchRandom())))) return
  heading.value?.scrollIntoView({ block: 'start' })
}
</script>

<template>
  <div class="page">
    <CollectionHeader :title="$t('nav.gallery')" :photos="all" />
    <div v-if="error" class="flex flex-col items-center gap-4 pt-16">
      <p role="alert">{{ $t('common.error') }}</p>
      <button type="button" class="btn btn-primary" @click="refresh()">
        {{ $t('album.retry') }}
      </button>
    </div>
    <EmptyCollection
      v-else-if="!chosen.length && (tools || !others.length)"
      :text="$t('album.emptyGallery')"
      :add="tools ? () => (editor.dialog.value = { kind: 'choose' }) : undefined"
      :add-label="$t('album.addPhoto')"
    />
    <PhotoGrid v-else-if="chosen.length" :photos="chosen" editable link-albums />
    <section v-if="others.length" class="mt-14">
      <h2 ref="heading" class="brush-line mb-5 text-2xl sm:text-3xl">{{ $t('gallery.random') }}</h2>
      <PhotoGrid :photos="others" link-albums />
      <div class="mt-8 flex justify-center">
        <button type="button" class="btn btn-secondary text-base" @click="shuffle">
          <AppIcon name="shuffle" />
          {{ $t('gallery.shuffle') }}
        </button>
      </div>
    </section>
    <PhotoLightbox :photos="all" editable link-albums />
    <LazyCollectionTools v-if="isAdmin" />
  </div>
</template>
