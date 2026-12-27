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
</script>

<template>
  <SectionDialog v-if="creating" :ids="ids" @close="emit('close')" />
  <BaseDialog v-else :title="$t('admin.toSection')" @close="emit('close')">
    <ul class="grid gap-1 sm:grid-cols-2">
      <li>
        <PlaceButton :label="$t('admin.newSection')" icon="plus" @click="creating = true" />
      </li>
      <li v-for="section of sections" :key="section.id">
        <PlaceButton
          :label="section.title"
          icon="images"
          :cover-id="coverOf(section.id)"
          :there="isThere(section.id)"
          @click="choose(section.id)"
        />
      </li>
      <li v-if="!isThere(null)">
        <PlaceButton :label="$t('admin.noSection')" icon="close" @click="choose(null)" />
      </li>
    </ul>
  </BaseDialog>
</template>
