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
/** The photos it can change places with. */
const near = computed(() => editor.around(props.photoId))
const index = computed(() => near.value.indexOf(props.photoId))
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
  const chosen = editor.selected.value
  if (chosen.length && !chosen.includes(props.photoId)) {
    list.push({
      label: t('admin.placeBefore', chosen.length),
      icon: 'left',
      run: () => editor.moveNextTo(chosen, props.photoId),
    })
  }
  const collection = editor.collection.value
  list.push({
    label: t(photo.value?.description ? 'admin.editText' : 'admin.addText'),
    icon: 'edit',
    run: () => (editor.dialog.value = { kind: 'describe', ids }),
  })
  const isFirst = at <= 0
  const isLast = at >= near.value.length - 1
  list.push(
    {
      label: t('admin.earlier'),
      icon: 'left',
      stay: true,
      disabled: isFirst,
      run: () => editor.moveTo(props.photoId, at - 1),
    },
    {
      label: t('admin.later'),
      icon: 'right',
      stay: true,
      disabled: isLast,
      run: () => editor.moveTo(props.photoId, at + 1),
    },
    {
      label: t('admin.showFirst'),
      icon: 'first',
      disabled: isFirst,
      run: () => editor.toFront(ids),
    },
    {
      label: t('admin.last'),
      icon: 'last',
      disabled: isLast,
      run: () => editor.moveTo(props.photoId, near.value.length - 1),
    }
  )
  if (collection?.kind === 'album') {
    list.push({
      label: t('admin.useCover'),
      icon: 'star',
      disabled: props.photoId === (collection.coverId ?? editor.ids.value[0]),
      run: () => editor.useAsCover(props.photoId),
    })
    list.push({
      label: t('admin.toSection'),
      icon: 'section',
      run: () => (editor.dialog.value = { kind: 'toSection', ids }),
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
        <p role="status">
          {{ $t('admin.position', { n: index + 1, total: near.length }) }}
        </p>
        <p v-if="places" class="break-words">{{ $t('admin.usedIn', { places }) }}</p>
      </div>
    </div>
  </ActionSheet>
</template>
