<script setup lang="ts">
import type { PhotoInfoDto } from '#shared/types/api'
import type { Action } from '~/utils/action'

const props = defineProps<{ photoId: string }>()
const emit = defineEmits<{ close: [] }>()

const { t, locale } = useI18n()
const editor = injectCollectionEditor()!
const info = ref<PhotoInfoDto>()

const photo = computed(() =>
  editor.collection.value?.photos.find((item) => item.id === props.photoId)
)
const index = computed(() => editor.ids.value.indexOf(props.photoId))
const placeName = usePlaceName()
const places = computed(() => info.value?.usedIn.map(placeName).join(', '))
const addedAt = computed(
  () =>
    info.value &&
    new Date(info.value.addedAt).toLocaleDateString(locale.value, { dateStyle: 'medium' })
)

const actions = computed<Action[]>(() => {
  const ids = [props.photoId]
  const at = index.value
  const list: Action[] = []
  if (at > 0) {
    const isAlbum = editor.collection.value?.kind === 'album'
    list.push(
      {
        label: t(isAlbum ? 'admin.useCover' : 'admin.showFirst'),
        icon: 'star',
        run: () => editor.toFront(ids),
      },
      {
        label: t('admin.earlier'),
        icon: 'left',
        run: () => editor.moveTo(props.photoId, at - 1),
      }
    )
  }
  if (at < editor.ids.value.length - 1) {
    list.push({
      label: t('admin.later'),
      icon: 'right',
      run: () => editor.moveTo(props.photoId, at + 1),
    })
  }
  return [
    ...list,
    {
      label: t('admin.addTo'),
      icon: 'folder',
      run: () => (editor.dialog.value = { kind: 'addTo', ids }),
    },
    {
      label: t('admin.download'),
      icon: 'download',
      href: `/api/admin/photos/${props.photoId}/original`,
    },
    {
      label: t('admin.removeHere'),
      icon: 'close',
      danger: true,
      run: () => (editor.dialog.value = { kind: 'remove', ids }),
    },
    {
      label: t('admin.deleteAll'),
      icon: 'trash',
      danger: true,
      run: () => (editor.dialog.value = { kind: 'deleteAll', ids }),
    },
  ]
})

onMounted(async () => {
  info.value = await $fetch<PhotoInfoDto>(`/api/admin/photos/${props.photoId}`).catch(
    () => undefined
  )
})
</script>

<template>
  <ActionSheet :title="photo?.name ?? ''" :actions="actions" @close="emit('close')">
    <div v-if="photo" class="mb-4 flex items-center gap-4">
      <img :src="mediaUrl(photo.id, 'sm')" alt="" class="h-24 w-24 rounded-xl object-cover" />
      <div class="text-muted min-h-24 min-w-0">
        <p class="text-ink font-semibold">♥ {{ photo.likes }} · {{ addedAt }}</p>
        <p v-if="places" class="break-words">{{ $t('admin.usedIn', { places }) }}</p>
      </div>
    </div>
  </ActionSheet>
</template>
