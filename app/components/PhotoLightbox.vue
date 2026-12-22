<script setup lang="ts">
import type { PhotoDto } from '#shared/types/api'

const props = defineProps<{ photos: PhotoDto[]; editable?: boolean }>()

const route = useRoute()
const router = useRouter()
const { tools } = useAdminTools()
const editor = injectCollectionEditor()

const openId = computed(
  () => props.photos.find((photo) => photo.id === route.query.photo)?.id ?? null
)
const manage = computed(() =>
  props.editable && tools.value && editor
    ? (id: string) => (editor.dialog.value = { kind: 'photo', ids: [id] })
    : undefined
)

let closing = false
watch(openId, () => (closing = false))

// the open photo was deleted or taken out of this collection
watch(
  () => props.photos,
  () => {
    if (route.query.photo && !openId.value) router.replace(withPhoto(undefined))
  }
)

const withPhoto = (photo?: string) => ({ query: { ...route.query, photo } })

function close() {
  // a second back() before the first lands would leave the page
  if (closing) return
  closing = true
  const plain = withPhoto(undefined)
  if (window.history.state?.back === router.resolve(plain).fullPath) router.back()
  else router.replace(plain)
}
</script>

<template>
  <Transition name="fade">
    <PhotoViewer
      v-if="openId"
      :photos="photos"
      :photo-id="openId"
      :on-manage="manage"
      @change="(id) => router.replace(withPhoto(id))"
      @close="close"
    />
  </Transition>
</template>
