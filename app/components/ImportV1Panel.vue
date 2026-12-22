<script setup lang="ts">
import type { ImportReportDto } from '#shared/types/api'

const emit = defineEmits<{ finished: [] }>()
const { t } = useI18n()
const { toast } = useToast()
const report = ref<ImportReportDto | null>(null)
const running = computed(() => report.value?.state === 'running')
let timer: ReturnType<typeof setTimeout> | undefined

async function poll(method: 'GET' | 'POST') {
  const wasRunning = running.value
  try {
    report.value =
      (await $fetch<ImportReportDto | null>('/api/admin/import-v1', { method })) ?? null
  } catch {
    if (wasRunning) timer = setTimeout(() => poll('GET'), 5000)
    else toast(t('common.error'))
    return
  }
  if (running.value) timer = setTimeout(() => poll('GET'), 1000)
  else if (wasRunning) emit('finished')
}

onMounted(() => poll('GET'))
onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <section class="text-base">
    <p>{{ $t('import.help') }}</p>
    <button type="button" class="btn btn-primary mt-4" :disabled="running" @click="poll('POST')">
      {{ $t('import.start') }}
    </button>
    <div v-if="report" class="mt-3" aria-live="polite">
      <p v-if="report.state === 'failed'" class="text-bloom">{{ $t('import.failed') }}</p>
      <p v-else>
        {{
          $t('import.progress', {
            done: report.done,
            total: report.total,
            imported: report.imported,
          })
        }}
      </p>
      <details v-if="report.missing.length" class="mt-2">
        <summary class="cursor-pointer">
          {{ $t('import.missing', { count: report.missing.length }) }}
        </summary>
        <ul class="mt-1 max-h-60 list-inside list-disc overflow-auto text-sm">
          <li v-for="path of report.missing" :key="path">{{ path }}</li>
        </ul>
      </details>
    </div>
  </section>
</template>
