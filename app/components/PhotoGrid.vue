<script setup lang="ts">
import type { PhotoDto } from '#shared/types/api'

const props = defineProps<{ photos: PhotoDto[]; editable?: boolean }>()

const open = useOpenPhoto()
const { tools } = useAdminTools()
const injected = injectCollectionEditor()
const editor = computed(() => (props.editable && tools.value ? injected : null))

const ratio = (photo: PhotoDto) => Number((photo.width / photo.height).toFixed(4))

const dragged = ref<string | null>(null)
const target = ref<string | null>(null)

function onDragStart(event: DragEvent, id: string) {
  event.dataTransfer?.setData('text/plain', id)
  dragged.value = id
}

function onDrop(id: string) {
  if (dragged.value && dragged.value !== id) {
    editor.value?.moveTo(dragged.value, editor.value.ids.value.indexOf(id))
  }
  endDrag()
}

function endDrag() {
  dragged.value = null
  target.value = null
}
</script>

<template>
  <p v-if="editor && photos.length > 1" class="text-muted mb-4 text-base pointer-coarse:hidden">
    {{ $t('admin.dragHint') }}
  </p>
  <!-- Every row is filled exactly: widths grow in proportion to the shape of each photo. -->
  <div class="flex flex-wrap gap-2 [--row:clamp(10rem,19vw,15.5rem)] sm:gap-3">
    <figure
      v-for="(photo, i) of photos"
      :key="photo.id"
      class="relative min-w-0"
      :style="{ flex: `${ratio(photo)} 1 calc(${ratio(photo)} * var(--row))` }"
      :class="{
        'outline-ink z-10 outline-6': editor?.selected.value.includes(photo.id),
        'outline-bloom z-10 outline-6 outline-dashed': target === photo.id && dragged !== photo.id,
        'opacity-40': dragged === photo.id,
      }"
      :draggable="editor ? true : undefined"
      @dragstart="onDragStart($event, photo.id)"
      @dragover="
        (event) => {
          if (!dragged) return
          event.preventDefault()
          target = photo.id
        }
      "
      @drop.prevent="onDrop(photo.id)"
      @dragend="endDrag"
    >
      <button
        type="button"
        class="block w-full overflow-hidden"
        :aria-label="$t('photo.open', { n: i + 1 })"
        @click="open(photo.id)"
      >
        <PhotoImage
          :photo="photo"
          :sizes="`(min-width: 640px) max(${Math.round(ratio(photo) * 24)}vw, 300px), 100vw`"
          alt=""
          draggable="false"
          class="h-auto w-full transition-[filter] duration-300 hover:brightness-110"
        />
      </button>
      <template v-if="editor">
        <button
          type="button"
          class="absolute top-2 left-2 rounded-lg"
          :aria-pressed="editor.selected.value.includes(photo.id)"
          :aria-label="$t('album.select', { name: photo.name })"
          @click="editor.toggle(photo.id)"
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
    </figure>
    <!-- keeps the photos of an unfinished last row at their normal height -->
    <i class="grow-[999]" aria-hidden="true" />
  </div>
</template>
