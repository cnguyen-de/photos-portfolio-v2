<script setup lang="ts">
const props = defineProps<{ ids: string[] }>()
const emit = defineEmits<{ close: [] }>()

const editor = injectCollectionEditor()!
const sections = computed(() => editor.collection.value?.sections ?? [])
// without any section there is nothing to choose from yet
const creating = ref(!sections.value.length)

const isThere = (sectionId: string | null) =>
  props.ids.every((id) => editor.sectionOf(id) === sectionId)
const coverOf = (sectionId: string | null) =>
  editor.collection.value?.photos.find((photo) => photo.sectionId === sectionId)?.id

function choose(sectionId: string | null) {
  emit('close')
  void editor.moveToSection(props.ids, sectionId)
}

const row =
  'enabled:hover:bg-soft flex min-h-11 w-full items-center gap-4 rounded-xl p-2 text-left text-base font-semibold disabled:text-muted'
</script>

<template>
  <SectionDialog v-if="creating" :ids="ids" @close="emit('close')" />
  <BaseDialog v-else :title="$t('admin.toSection')" @close="emit('close')">
    <ul class="grid gap-1 sm:grid-cols-2">
      <li>
        <button type="button" :class="row" @click="creating = true">
          <AlbumThumb icon="plus" />
          {{ $t('admin.newSection') }}
        </button>
      </li>
      <li v-for="section of sections" :key="section.id">
        <button
          type="button"
          :class="row"
          :disabled="isThere(section.id)"
          @click="choose(section.id)"
        >
          <AlbumThumb :cover-id="coverOf(section.id)" icon="images" />
          <span class="min-w-0 break-words">
            {{ section.title }}
            <span v-if="isThere(section.id)" class="block text-sm font-normal">
              {{ $t('admin.alreadyThere') }}
            </span>
          </span>
        </button>
      </li>
      <li v-if="!isThere(null)">
        <button type="button" :class="row" @click="choose(null)">
          <AlbumThumb icon="close" />
          {{ $t('admin.noSection') }}
        </button>
      </li>
    </ul>
  </BaseDialog>
</template>
