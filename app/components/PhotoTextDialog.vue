<script setup lang="ts">
const props = defineProps<{ photoId: string }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const { toast } = useToast()
const editor = injectCollectionEditor()!
const text = editor.collection.value?.photos.find(({ id }) => id === props.photoId)?.description

async function save({ description }: { description: string }) {
  await $fetch(`/api/admin/photos/${props.photoId}`, { method: 'PATCH', body: { description } })
  emit('close')
  if (await editor.reload()) toast(t('admin.saved'))
}
</script>

<template>
  <TextDialog
    :heading="$t(text ? 'admin.editText' : 'admin.addText')"
    :text="text ?? ''"
    :save="save"
    @close="emit('close')"
  >
    <img :src="mediaUrl(photoId, 'sm')" alt="" class="max-h-40 rounded-xl" />
  </TextDialog>
</template>
