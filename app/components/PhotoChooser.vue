<script setup lang="ts">
import type { AlbumSummaryDto, CollectionDto, PhotoDto } from '#shared/types/api'

const props = defineProps<{ collectionId: string }>()
const emit = defineEmits<{ close: []; added: [] }>()

const { run } = useAdminAction()
const albums = ref<AlbumSummaryDto[]>()
const photosByAlbum = ref<Record<string, PhotoDto[]>>({})
const openId = ref<string>()
const selected = ref<string[]>([])
const failed = ref(false)
const adding = ref(false)

async function attempt(action: () => Promise<unknown>) {
  failed.value = false
  const ok = await run(action)
  failed.value = !ok
  return ok
}

async function toggleAlbum(id: string) {
  openId.value = openId.value === id ? undefined : id
  if (!openId.value || photosByAlbum.value[id]) return
  const ok = await attempt(async () => {
    photosByAlbum.value[id] = (await $fetch<CollectionDto>(`/api/collections/${id}`)).photos
  })
  if (!ok && openId.value === id) openId.value = undefined
}

function toggle(id: string) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((item) => item !== id)
    : [...selected.value, id]
}

async function add() {
  adding.value = true
  const ok = await attempt(() =>
    $fetch(`/api/admin/collections/${props.collectionId}/photos`, {
      method: 'POST',
      body: { ids: selected.value },
    })
  )
  adding.value = false
  if (ok) emit('added')
}

onMounted(() =>
  attempt(async () => {
    albums.value = (await $fetch<AlbumSummaryDto[]>('/api/albums')).filter(
      (album) => album.photoCount > 0 && album.id !== props.collectionId
    )
  })
)
</script>

<template>
  <BaseDialog :title="$t('album.addPhoto')" @close="emit('close')">
    <p v-if="albums?.length === 0" class="text-muted">{{ $t('album.none') }}</p>
    <div v-for="album of albums" :key="album.id" class="mb-2 rounded-lg bg-soft">
      <button
        type="button"
        :aria-expanded="openId === album.id"
        class="w-full rounded-md p-3 text-left text-lg hover:underline"
        @click="toggleAlbum(album.id)"
      >
        {{ album.title }}
        <span class="ml-2 text-base text-muted"
          >{{ album.photoCount }} {{ $t('album.photo', album.photoCount) }}</span
        >
      </button>
      <div
        v-if="openId === album.id"
        class="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-3 p-3"
      >
        <button
          v-for="(photo, index) of photosByAlbum[album.id]"
          :key="photo.id"
          type="button"
          :aria-pressed="selected.includes(photo.id)"
          :aria-label="
            $t('album.select', { name: photo.name || $t('photo.alt', { n: index + 1 }) })
          "
          class="relative aspect-square cursor-pointer bg-paper rounded-md border-4"
          :class="selected.includes(photo.id) ? 'border-bloom' : 'border-transparent'"
          @click="toggle(photo.id)"
        >
          <img
            :src="mediaUrl(photo.id, 'sm')"
            alt=""
            loading="lazy"
            class="h-full w-full rounded object-cover transition-transform duration-100"
            :class="{ 'scale-90': selected.includes(photo.id) }"
          />
          <TileCheck :checked="selected.includes(photo.id)" class="absolute top-2 left-2" />
        </button>
      </div>
    </div>

    <div
      class="sticky -bottom-4 -mx-4 -mb-4 sm:-bottom-6 sm:-mx-6 sm:-mb-6 flex flex-wrap items-center justify-end gap-2 bg-paper p-4"
    >
      <p v-if="failed" role="alert" class="mr-auto text-bloom">{{ $t('common.error') }}</p>
      <span v-else class="mr-auto text-muted">{{
        $t('album.selected', { n: selected.length })
      }}</span>
      <button type="button" class="btn btn-secondary" @click="emit('close')">
        {{ $t('common.cancel') }}
      </button>
      <button
        type="button"
        :disabled="adding || !selected.length"
        class="btn btn-primary"
        @click="add"
      >
        {{ $t('common.add') }}
      </button>
    </div>
  </BaseDialog>
</template>
