<script setup lang="ts">
import type { PhotoDto } from '#shared/types/api'

const props = defineProps<{
  photos: PhotoDto[]
  photoId: string
  onManage?: (id: string) => void
  linkAlbums?: boolean
}>()
const emit = defineEmits<{ change: [id: string]; close: [] }>()

const { t } = useI18n()
const { toast } = useToast()

const dialog = useTemplateRef('dialog')
const closeButton = useTemplateRef('closeButton')
const strip = useTemplateRef('strip')

const index = computed(() => props.photos.findIndex((photo) => photo.id === props.photoId))
const photo = computed(() => props.photos[index.value])
const ratio = computed(() => (photo.value ? photo.value.width / photo.value.height : 1))
const fit = computed(() => `min(100cqw, ${ratio.value * 100}cqh, ${photo.value?.width}px)`)

function step(delta: number) {
  const next = props.photos[index.value + delta]
  if (next) emit('change', next.id)
}

function onImageClick(event: MouseEvent) {
  const { left, width } = (event.currentTarget as HTMLElement).getBoundingClientRect()
  step(event.clientX > left + width / 2 ? 1 : -1)
}

let touch: { x: number; y: number } | null = null

function onTouchStart(event: TouchEvent) {
  const [first] = event.touches
  touch = event.touches.length === 1 && first ? { x: first.clientX, y: first.clientY } : null
}

function onTouchEnd(event: TouchEvent) {
  const end = event.changedTouches[0]
  if (!touch || !end) return
  const dx = end.clientX - touch.x
  const dy = end.clientY - touch.y
  touch = null
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1)
}

async function share() {
  const url = window.location.href
  if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
    // rejects when the visitor closes the share sheet, which is not an error
    await navigator.share({ url }).catch(() => {})
    return
  }
  try {
    await navigator.clipboard.writeText(url)
    toast(t('photo.linkCopied'))
  } catch {
    toast(t('common.error'))
  }
}

function trapFocus(event: KeyboardEvent) {
  const items = [
    ...(dialog.value?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], [tabindex]') ??
      []),
  ].filter((item) => item.checkVisibility())
  const at = items.indexOf(document.activeElement as HTMLElement)
  const edge = event.shiftKey ? 0 : items.length - 1
  if (at !== -1 && at !== edge) return
  event.preventDefault()
  items.at(event.shiftKey ? -1 : 0)?.focus()
}

function onKeydown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  // a menu opened on top of the viewer handles its own keys
  if (document.querySelector('dialog[open]')) return
  if (event.key === 'Escape') emit('close')
  else if (event.key === 'ArrowLeft') step(-1)
  else if (event.key === 'ArrowRight') step(1)
  else if (event.key === 'Tab') trapFocus(event)
}

let opener: HTMLElement | null = null
let overflow = ''

onMounted(() => {
  opener = document.activeElement as HTMLElement | null
  overflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  window.addEventListener('keydown', onKeydown)
  closeButton.value?.focus()
  watch(
    index,
    (at) => {
      for (const neighbour of [props.photos[at - 1], props.photos[at + 1]]) {
        if (neighbour) new Image().src = mediaUrl(neighbour.id, 'md')
      }
      const thumb = strip.value?.children[at] as HTMLElement | undefined
      strip.value?.scrollTo({
        left: (thumb?.offsetLeft ?? 0) - strip.value.clientWidth / 2,
        behavior: 'smooth',
      })
    },
    { immediate: true, flush: 'post' }
  )
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.documentElement.style.overflow = overflow
  opener?.focus({ preventScroll: true })
})

const arrow =
  'absolute top-1/2 flex h-16 w-11 -translate-y-1/2 items-center justify-center rounded-lg bg-black/60 text-white hover:bg-black/85'
</script>

<template>
  <div
    v-if="photo"
    ref="dialog"
    role="dialog"
    aria-modal="true"
    :aria-label="$t('photo.alt', { n: index + 1 })"
    class="bg-night fixed inset-0 z-40 flex flex-col [&_:focus-visible]:outline-white"
  >
    <div class="flex flex-wrap items-center justify-end gap-1 p-2 text-white sm:gap-2 sm:px-3">
      <p
        class="mr-auto px-2 text-base font-semibold tabular-nums"
        :class="{ 'max-sm:hidden': onManage }"
        aria-live="polite"
      >
        {{ $t('photo.position', { n: index + 1, total: photos.length }) }}
      </p>
      <button
        v-if="onManage"
        type="button"
        class="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/15"
        :aria-label="$t('admin.photoActions', { name: photo.name })"
        @click="onManage(photo.id)"
      >
        <AppIcon name="more" />
      </button>
      <LikeButton :photo="photo" labelled />
      <button
        type="button"
        class="flex min-h-10 items-center rounded-lg px-3 font-semibold hover:bg-white/15 sm:px-4"
        @click="share"
      >
        {{ $t('photo.share') }}
      </button>
      <button
        ref="closeButton"
        type="button"
        class="btn text-night border-white bg-white hover:bg-white/85 max-sm:px-3"
        @click="emit('close')"
      >
        <AppIcon name="close" class="max-sm:hidden" />
        {{ $t('photo.close') }}
      </button>
    </div>
    <!-- only here, or swiping through the small photos below would also turn the page -->
    <div
      class="relative min-h-0 grow"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <div
        class="@container-size flex h-full touch-pinch-zoom items-center justify-center"
        @click.self="emit('close')"
      >
        <PhotoImage
          :key="photo.id"
          :photo="photo"
          :sizes="`min(100vw, ${ratio * 100}vh)`"
          :alt="$t('photo.alt', { n: index + 1 })"
          class="h-auto cursor-pointer select-none [view-transition-name:photo]"
          :style="{ width: fit }"
          loading="eager"
          @click="onImageClick"
        />
      </div>
      <button
        v-if="index > 0"
        type="button"
        :class="arrow"
        class="left-2"
        :aria-label="$t('photo.previous')"
        @click="step(-1)"
      >
        <AppIcon name="left" class="h-7! w-7!" />
      </button>
      <button
        v-if="index < photos.length - 1"
        type="button"
        :class="arrow"
        class="right-2"
        :aria-label="$t('photo.next')"
        @click="step(1)"
      >
        <AppIcon name="right" class="h-7! w-7!" />
      </button>
    </div>
    <!-- can be focused, because a long text scrolls -->
    <p
      v-if="photo.description"
      :key="photo.id"
      tabindex="0"
      class="mx-auto max-h-[22vh] w-fit max-w-prose shrink-0 overflow-y-auto px-4 py-2 text-base break-words whitespace-pre-wrap text-white focus-visible:outline-offset-[-3px]"
    >
      {{ photo.description }}
    </p>
    <AlbumLinks
      v-if="linkAlbums && photo.albums.length"
      :albums="photo.albums"
      class="shrink-0 justify-center px-4 text-white"
    />
    <div
      v-if="photos.length > 1"
      ref="strip"
      class="hidden shrink-0 gap-2 overflow-x-auto p-3 [@media(min-height:700px)]:flex"
    >
      <button
        v-for="(item, i) of photos"
        :key="item.id"
        type="button"
        class="h-16 w-16 shrink-0 overflow-hidden rounded first:ml-auto last:mr-auto"
        :class="i === index ? 'ring-3 ring-white' : 'opacity-60 hover:opacity-100'"
        :aria-label="$t('photo.open', { n: i + 1 })"
        :aria-current="i === index ? 'true' : undefined"
        @click="emit('change', item.id)"
      >
        <img
          :src="mediaUrl(item.id, 'sm')"
          alt=""
          loading="lazy"
          class="h-full w-full object-cover"
        />
      </button>
    </div>
  </div>
</template>
