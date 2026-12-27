<script setup lang="ts">
import type { PhotoDto } from '#shared/types/api'

const props = defineProps<{ photos: PhotoDto[]; editable?: boolean; linkAlbums?: boolean }>()

const route = useRoute()
const router = useRouter()
const { tools } = useAdminTools()
const editor = injectCollectionEditor()

const openId = computed(
  () => props.photos.find((photo) => photo.id === route.query.photo)?.id ?? null
)
const manage = computed(() =>
  props.editable && tools.value && editor?.ids.value.includes(openId.value ?? '')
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

const withPhoto = (photo?: string) => ({ query: { ...route.query, photo }, hash: route.hash })

/** Goes back if that closes the photo, so that the history does not grow. */
async function leave() {
  const plain = withPhoto(undefined)
  if (window.history.state?.back !== router.resolve(plain).fullPath) return router.replace(plain)
  router.back()
  await until(() => !openId.value)
}

const until = (done: () => boolean) =>
  new Promise<void>((resolve) => {
    const stop = watch(done, (yes) => {
      if (!yes) return
      stop()
      resolve()
    })
  })

function close() {
  // a second back() before the first lands would leave the page
  if (closing) return
  closing = true
  const id = openId.value
  void morph(leave, { to: () => (id ? thumbnailOf(id) : null) })
}
</script>

<template>
  <Transition name="fade" :css="!morphing">
    <PhotoViewer
      v-if="openId"
      :photos="photos"
      :photo-id="openId"
      :on-manage="manage"
      :link-albums="linkAlbums"
      @change="(id) => router.replace(withPhoto(id))"
      @close="close"
    />
  </Transition>
</template>
