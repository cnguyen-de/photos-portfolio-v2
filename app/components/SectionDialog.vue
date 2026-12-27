<script setup lang="ts">
import type { SectionDto } from '#shared/types/api'

const props = defineProps<{
  section?: SectionDto
  /** Photos to put into a new section. */
  ids?: string[]
}>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const { toast } = useToast()
const editor = injectCollectionEditor()!

async function save(body: { title: string; description: string }) {
  let id = props.section?.id
  if (id) {
    await $fetch(`/api/admin/sections/${id}`, { method: 'PATCH', body })
  } else {
    const url = `/api/admin/collections/${editor.collection.value?.id}/sections`
    const created = await $fetch<{ id: string }>(url, {
      method: 'POST',
      body: { ...body, ids: props.ids },
    })
    id = created.id
    editor.selected.value = []
  }
  emit('close')
  if (!(await editor.reload())) return
  toast(t('admin.saved'))
  if (props.section) return
  // it is at the end of the album, often far below what is on screen
  await nextTick()
  document.getElementById(`section-${id}`)?.scrollIntoView()
}
</script>

<template>
  <TextDialog
    :heading="$t(section ? 'admin.details' : 'admin.newSection')"
    :title="section?.title ?? ''"
    :text="section?.description ?? ''"
    :save="save"
    @close="emit('close')"
  />
</template>
