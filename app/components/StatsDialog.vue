<script setup lang="ts">
import type { StatsDto } from '#shared/types/api'

const emit = defineEmits<{ close: [] }>()
const { run } = useAdminAction()
const stats = ref<StatsDto>()

onMounted(() =>
  run(async () => {
    stats.value = await $fetch<StatsDto>('/api/admin/stats')
  })
)
</script>

<template>
  <BaseDialog :title="$t('admin.stats')" @close="emit('close')">
    <div v-if="stats" class="space-y-6">
      <dl class="grid grid-cols-2 gap-3">
        <div
          v-for="[label, value] of [
            ['stats.likes', stats.likes],
            ['stats.week', stats.likesThisWeek],
            ['stats.photos', stats.photos],
            ['stats.albums', stats.albums],
          ] as const"
          :key="label"
          class="flex flex-col-reverse justify-end rounded-xl bg-soft p-4"
        >
          <dt class="text-muted">{{ $t(label) }}</dt>
          <dd class="text-3xl font-semibold">{{ value }}</dd>
        </div>
      </dl>
      <section>
        <h3 class="mb-2 text-lg font-semibold">{{ $t('stats.top') }}</h3>
        <p v-if="!stats.top.length">{{ $t('stats.none') }}</p>
        <ol v-else class="space-y-2">
          <li
            v-for="photo of stats.top"
            :key="photo.id"
            class="flex items-center gap-4 rounded-xl bg-soft p-2"
          >
            <img :src="mediaUrl(photo.id, 'sm')" alt="" class="h-16 w-16 rounded-xl object-cover" />
            <span class="min-w-0 grow truncate">{{ photo.name }}</span>
            <span class="pr-3 text-base font-semibold">♥ {{ photo.likes }}</span>
          </li>
        </ol>
      </section>
    </div>
  </BaseDialog>
</template>
