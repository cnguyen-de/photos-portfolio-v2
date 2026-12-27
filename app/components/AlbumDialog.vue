<script setup lang="ts">
import type { CollectionDto } from '#shared/types/api'

const props = defineProps<{
  album?: Pick<CollectionDto, 'id' | 'slug' | 'title' | 'description'>
}>()
type Saved = Pick<CollectionDto, 'id' | 'slug' | 'title'>
const emit = defineEmits<{ close: []; saved: [album: Saved] }>()

async function save(body: { title: string; description: string }) {
  if (props.album) {
    await $fetch(`/api/admin/collections/${props.album.id}`, { method: 'PATCH', body })
    emit('saved', { ...props.album, title: body.title })
  } else {
    emit('saved', await $fetch<Saved>('/api/admin/collections', { method: 'POST', body }))
  }
}
</script>

<template>
  <TextDialog
    :heading="$t(album ? 'admin.details' : 'album.newAlbum')"
    :title="album?.title ?? ''"
    :text="album?.description ?? ''"
    :save="save"
    @close="emit('close')"
  />
</template>
