<script setup lang="ts">
import type { PhotoDto, SectionDto } from '#shared/types/api'
import type { Action } from '~/utils/action'

const props = defineProps<{
  section: SectionDto
  photos: PhotoDto[]
  /** How many photos of the album come before this section. */
  start: number
  /** The address of the album. */
  link: string
}>()

const { t } = useI18n()
const share = useShare()
const { tools } = useAdminTools()
const editor = injectCollectionEditor()!
const open = ref<'menu' | 'edit' | 'delete' | null>(null)

const sections = computed(() => editor.collection.value?.sections ?? [])
const index = computed(() => sections.value.findIndex(({ id }) => id === props.section.id))

// stays the same when the section gets another title
const anchor = computed(() => `section-${props.section.id}`)

const actions = computed<Action[]>(() => {
  const { id } = props.section
  return [
    { label: t('admin.details'), icon: 'edit', run: () => (open.value = 'edit') },
    { label: t('admin.addPhotos'), icon: 'plus', run: () => editor.pickFiles(id) },
    {
      label: t('album.addPhoto'),
      icon: 'images',
      run: () => (editor.dialog.value = { kind: 'choose', sectionId: id }),
    },
    ...stepActions(
      [
        { label: t('admin.sectionUp'), icon: 'up' },
        { label: t('admin.sectionDown'), icon: 'down' },
      ],
      index.value,
      sections.value.length,
      (place) => editor.moveSection(id, place)
    ),
    {
      label: t('admin.deleteSection'),
      icon: 'trash',
      danger: true,
      run: () => (open.value = 'delete'),
    },
  ]
})

function onDelete() {
  open.value = null
  void editor.deleteSection(props.section.id)
}
</script>

<template>
  <section
    :id="anchor"
    :aria-labelledby="`title-${section.id}`"
    class="mt-14 scroll-mt-4"
    :class="{
      'outline-bloom rounded-sm outline-3 outline-offset-8 outline-dashed':
        editor.drag.targetArea.value === section.id,
    }"
    v-bind="tools ? editor.drag.area(section.id) : {}"
  >
    <div class="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3">
      <h2 :id="`title-${section.id}`" class="brush-line min-w-0 text-2xl break-words sm:text-3xl">
        {{ section.title }}
      </h2>
      <MoreButton
        v-if="tools"
        :name="section.title"
        class="bg-soft shrink-0"
        @click="open = 'menu'"
      />
      <button
        v-if="photos.length"
        type="button"
        class="btn btn-secondary text-base"
        :aria-label="$t('album.shareSection', { name: section.title })"
        @click="share(`${link}#${anchor}`)"
      >
        <AppIcon name="share" />
        {{ $t('photo.share') }}
      </button>
    </div>
    <p
      v-if="section.description"
      class="mb-5 max-w-prose text-lg leading-relaxed break-words whitespace-pre-wrap"
    >
      {{ section.description }}
    </p>
    <PhotoGrid v-if="photos.length" :photos="photos" :start="start" editable />
    <EmptyCollection
      v-else
      :text="$t('admin.hiddenAlbum')"
      :add="() => editor.pickFiles(section.id)"
    />

    <!-- outside, because an open dialog closes when the section around it changes places -->
    <Teleport to="body">
      <ActionSheet
        v-if="open === 'menu'"
        :title="section.title"
        :actions="actions"
        @close="open = null"
      />
      <SectionDialog v-else-if="open === 'edit'" :section="section" @close="open = null" />
      <ConfirmDialog
        v-else-if="open === 'delete'"
        :message="$t('admin.confirmDeleteSection', { name: section.title })"
        @confirm="onDelete"
        @close="open = null"
      >
        <p class="mb-6 text-base">{{ $t('admin.sectionPhotosKept') }}</p>
      </ConfirmDialog>
    </Teleport>
  </section>
</template>
