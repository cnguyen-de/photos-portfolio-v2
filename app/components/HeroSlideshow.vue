<script setup lang="ts">
import type { PhotoDto } from '#shared/types/api'

const props = defineProps<{ photos: PhotoDto[] }>()

const route = useRoute()
const openPhoto = useOpenPhoto()

const index = ref(0)
const covered = ref<PhotoDto>()
const playing = ref(false)
const photo = computed(() => props.photos[index.value] ?? props.photos[0])

let timer: ReturnType<typeof setInterval> | undefined

function stop() {
  clearInterval(timer)
  playing.value = false
}

function play() {
  stop()
  playing.value = true
  timer = setInterval(() => {
    // stay on the photo while the visitor looks at it in the viewer
    if (!route.query.photo) show(index.value + 1)
  }, 8_000)
}

function show(target: number) {
  const total = props.photos.length
  covered.value = photo.value
  index.value = (target + total) % total
}

function step(delta: number) {
  stop()
  show(index.value + delta)
}

function open() {
  stop()
  if (photo.value) openPhoto(photo.value.id)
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

function onKeydown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  if (route.query.photo || document.querySelector('dialog[open]')) return
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  step(event.key === 'ArrowRight' ? 1 : -1)
}

onMounted(() => {
  if (props.photos.length < 2) return
  window.addEventListener('keydown', onKeydown)
  watch(
    index,
    (at) => {
      const next = props.photos[(at + 1) % props.photos.length]
      if (next) new Image().src = mediaUrl(next.id, 'lg')
    },
    { immediate: true }
  )
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) play()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  stop()
})
</script>

<template>
  <section v-if="photo" :aria-label="$t('nav.homepage')">
    <button
      type="button"
      class="block h-[max(12rem,min(calc(100svh-14rem),46vw))] w-full"
      :aria-label="$t('photo.open', { n: index + 1 })"
      @click="open"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <span class="brush-photo relative block h-full w-full">
        <PhotoImage
          v-if="covered"
          :photo="covered"
          sizes="100vw"
          alt=""
          loading="eager"
          class="absolute inset-0 h-full w-full object-cover"
        />
        <PhotoImage
          :key="photo.id"
          :photo="photo"
          sizes="100vw"
          alt=""
          loading="eager"
          fetchpriority="high"
          draggable="false"
          class="absolute inset-0 h-full w-full object-cover select-none"
          :class="{ 'animate-[paint_0.9s_cubic-bezier(0.5,0,0.3,1)_both]': covered }"
        />
      </span>
    </button>
    <div v-if="photos.length > 1" class="flex justify-center pt-2">
      <div class="flex items-center">
        <button type="button" class="btn-icon" :aria-label="$t('photo.previous')" @click="step(-1)">
          <AppIcon name="left" />
        </button>
        <span class="px-1 text-base font-semibold tabular-nums">
          {{ $t('photo.position', { n: index + 1, total: photos.length }) }}
        </span>
        <button type="button" class="btn-icon" :aria-label="$t('photo.next')" @click="step(1)">
          <AppIcon name="right" />
        </button>
        <button
          type="button"
          class="btn-icon"
          :aria-label="$t(playing ? 'photo.pause' : 'photo.play')"
          @click="playing ? stop() : play()"
        >
          <AppIcon :name="playing ? 'pause' : 'play'" />
        </button>
      </div>
    </div>
  </section>
</template>
