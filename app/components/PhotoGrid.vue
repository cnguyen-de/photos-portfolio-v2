<script setup lang="ts">
import type { PhotoDto } from '#shared/types/api'

const props = defineProps<{
  photos: PhotoDto[]
  editable?: boolean
  /** Names and links the albums of each photo below it. */
  linkAlbums?: boolean
}>()

const open = useOpenPhoto()
const { tools } = useAdminTools()
const injected = injectCollectionEditor()
const editor = computed(() => (props.editable && tools.value ? injected : null))

const selecting = computed(() => !!editor.value?.selected.value.length)

function onPhoto(photo: PhotoDto, event: MouseEvent) {
  if (editor.value && selecting.value) editor.value.toggle(photo.id, event.shiftKey)
  else void open(photo.id, thumbnailOf(photo.id))
}

const ratio = (photo: PhotoDto) => Number((photo.width / photo.height).toFixed(4))

/** Dragging one of the selected photos takes the others along. */
const together = (id: string) => {
  const chosen = editor.value?.selected.value ?? []
  return chosen.includes(id) ? chosen : [id]
}

const { tile, tileClass, dragged } = useDragOrder(
  computed(() => props.photos.map((photo) => photo.id)),
  (id, onto, behind) => editor.value?.moveNextTo(together(id), onto, behind)
)

// the cover of the album card that led here grows into this photo
onMounted(() => {
  const cover = morphingCover()
  if (cover && props.photos.some((photo) => photo.id === cover))
    nameForMorph(inView(thumbnailOf(cover)))
})
</script>

<template>
  <p v-if="editor && photos.length > 1" class="text-muted mb-4 text-base pointer-coarse:hidden">
    {{ $t(selecting ? 'admin.selectHint' : 'admin.dragHint') }}
  </p>
  <!-- Every row is filled exactly: widths grow in proportion to the shape of each photo. -->
  <div class="flex flex-wrap gap-2 [--row:clamp(10rem,19vw,15.5rem)] sm:gap-3">
    <figure
      v-for="(photo, i) of photos"
      :key="photo.id"
      class="relative min-w-0"
      :style="{ flex: `${ratio(photo)} 1 calc(${ratio(photo)} * var(--row))` }"
      :class="[
        { 'outline-bloom z-10 outline-4': editor?.selected.value.includes(photo.id) },
        tileClass(photo.id),
        { 'opacity-40': dragged && together(dragged).includes(photo.id) },
      ]"
      v-bind="editor ? tile(photo.id) : {}"
    >
      <div class="relative">
        <button
          type="button"
          class="block w-full overflow-hidden"
          :aria-label="
            selecting ? $t('album.select', { name: photo.name }) : $t('photo.open', { n: i + 1 })
          "
          :aria-pressed="selecting ? editor?.selected.value.includes(photo.id) : undefined"
          @click="onPhoto(photo, $event)"
        >
          <PhotoImage
            :photo="photo"
            :data-photo="photo.id"
            :sizes="`(min-width: 640px) max(${Math.round(ratio(photo) * 24)}vw, 300px), 100vw`"
            alt=""
            class="h-auto w-full transition-[filter] duration-300 hover:brightness-110"
          />
        </button>
        <template v-if="editor">
          <button
            type="button"
            class="absolute top-2 left-2 rounded-lg"
            :aria-pressed="editor.selected.value.includes(photo.id)"
            :aria-label="$t('album.select', { name: photo.name })"
            @click="editor.toggle(photo.id, $event.shiftKey)"
          >
            <TileCheck :checked="editor.selected.value.includes(photo.id)" />
          </button>
          <button
            type="button"
            class="btn-icon absolute top-2 right-2"
            :aria-label="$t('admin.photoActions', { name: photo.name })"
            @click="editor.dialog.value = { kind: 'photo', ids: [photo.id] }"
          >
            <AppIcon name="more" />
          </button>
        </template>
        <LikeButton :photo="photo" on-photo class="absolute right-2 bottom-2" />
      </div>
      <figcaption v-if="photo.description || linkAlbums">
        <span v-if="photo.description" class="mt-1.5 line-clamp-2 text-base break-words">
          {{ photo.description }}
        </span>
        <AlbumLinks v-if="linkAlbums" :albums="photo.albums" />
      </figcaption>
    </figure>
    <!-- keeps the photos of an unfinished last row at their normal height -->
    <i class="grow-[999]" aria-hidden="true" />
  </div>
</template>
