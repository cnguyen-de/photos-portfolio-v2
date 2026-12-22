<script setup lang="ts">
import type { CollectionDto } from '#shared/types/api'

const { t } = useI18n()
const route = useRoute()
const { origin } = useRequestURL()

const { data, error, refresh } = await useFetch<CollectionDto>('/api/collections/gallery', {
  deep: true,
})

const shared = computed(() => data.value?.photos.find((photo) => photo.id === route.query.photo))

useSeoMeta({
  title: () => t('nav.gallery'),
  ogTitle: () => (shared.value ? t('nav.gallery') : undefined),
  ogImage: () => (shared.value ? origin + mediaUrl(shared.value.id, 'md') : undefined),
})

const { isAdmin, tools } = useAdminTools()
const editor = useCollectionEditor(data)
</script>

<template>
  <div class="page">
    <CollectionHeader :title="$t('nav.gallery')" :photos="data?.photos ?? []" />
    <div v-if="error" class="flex flex-col items-center gap-4 pt-16">
      <p role="alert">{{ $t('common.error') }}</p>
      <button type="button" class="btn btn-primary" @click="refresh()">
        {{ $t('album.retry') }}
      </button>
    </div>
    <EmptyCollection
      v-else-if="!data?.photos.length"
      :text="$t('album.emptyGallery')"
      :add="tools ? editor.pickFiles : undefined"
    />
    <PhotoGrid v-else :photos="data.photos" editable />
    <PhotoLightbox :photos="data?.photos ?? []" editable />
    <LazyCollectionTools v-if="isAdmin" />
  </div>
</template>
