<script setup lang="ts">
import type { AlbumSummaryDto, CollectionDto, PhotoDto } from '#shared/types/api'

const props = defineProps<{ collectionId: string; sectionId?: string }>()
const emit = defineEmits<{ close: []; added: [] }>()

const { run } = useAdminAction()
const here = injectCollectionEditor()!.ids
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

/** The photos of an album that can still be added. */
const free = (albumId: string) =>
  (photosByAlbum.value[albumId] ?? [])
    .map((photo) => photo.id)
    .filter((id) => !here.value.includes(id))
const isAllSelected = (albumId: string) => free(albumId).every((id) => selected.value.includes(id))

function toggleAll(albumId: string) {
  const all = free(albumId)
  selected.value = isAllSelected(albumId)
    ? selected.value.filter((id) => !all.includes(id))
    : [...new Set([...selected.value, ...all])]
}

async function add() {
  adding.value = true
  const ok = await attempt(() =>
    $fetch(`/api/admin/collections/${props.collectionId}/photos`, {
      method: 'POST',
      body: { ids: selected.value, sectionId: props.sectionId },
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
  <BaseDialog
    :title="$t('album.addPhoto')"
    :locked="selected.length > 0"
    :busy="adding"
    @close="emit('close')"
  >
    <p v-if="albums?.length === 0" class="text-muted">{{ $t('admin.nothingToChoose') }}</p>
    <div v-for="album of albums" :key="album.id" class="mb-2 rounded-lg bg-soft">
      <button
        type="button"
        :aria-expanded="openId === album.id"
        class="group flex w-full items-center gap-4 rounded-md p-2 text-left text-lg"
        @click="toggleAlbum(album.id)"
      >
        <AlbumThumb :cover-id="album.coverId" />
        <span class="min-w-0 grow break-words group-hover:underline">{{ album.title }}</span>
        <span class="text-muted shrink-0 text-base">
          {{ album.photoCount }} {{ $t('album.photo', album.photoCount) }}
        </span>
        <AppIcon
          name="right"
          class="transition-transform"
          :class="{ 'rotate-90': openId === album.id }"
        />
      </button>
      <div v-if="openId === album.id && photosByAlbum[album.id]" class="p-3 pt-0">
        <button
          v-if="free(album.id).length > 1"
          type="button"
          class="link mb-1"
          :aria-pressed="isAllSelected(album.id)"
          @click="toggleAll(album.id)"
        >
          {{ $t('admin.selectAlbum') }}
        </button>
        <div class="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-3">
          <button
            v-for="(photo, index) of photosByAlbum[album.id]"
            :key="photo.id"
            type="button"
            :disabled="here.includes(photo.id)"
            :aria-pressed="selected.includes(photo.id)"
            :aria-label="
              $t('album.select', { name: photo.name || $t('photo.alt', { n: index + 1 }) })
            "
            class="bg-paper relative aspect-square rounded-md border-4"
            :class="selected.includes(photo.id) ? 'border-bloom' : 'border-transparent'"
            @click="toggle(photo.id)"
          >
            <img
              :src="mediaUrl(photo.id, 'sm')"
              alt=""
              loading="lazy"
              class="h-full w-full rounded object-cover transition-transform duration-100"
              :class="{
                'scale-90': selected.includes(photo.id),
                'opacity-40': here.includes(photo.id),
              }"
            />
            <span
              v-if="here.includes(photo.id)"
              class="bg-paper absolute inset-x-1 bottom-1 rounded px-1 text-sm font-semibold"
            >
              {{ $t('admin.alreadyThere') }}
            </span>
            <TileCheck
              v-else
              :checked="selected.includes(photo.id)"
              class="absolute top-2 left-2"
            />
          </button>
        </div>
      </div>
    </div>

    <div
      class="sticky -bottom-4 -mx-4 -mb-4 sm:-bottom-6 sm:-mx-6 sm:-mb-6 flex flex-wrap items-center justify-end gap-2 bg-paper p-4"
    >
      <p v-if="failed" role="alert" class="mr-auto text-bloom">{{ $t('common.error') }}</p>
      <span v-else class="mr-auto text-muted">{{
        $t('album.selected', { n: selected.length })
      }}</span>
      <button type="button" class="btn btn-secondary" :disabled="adding" @click="emit('close')">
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
