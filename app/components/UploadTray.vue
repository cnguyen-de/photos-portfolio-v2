<script setup lang="ts">
const { uploads, active, done, total, progress, retry, dismiss } = useUploads()
const LIMIT = MAX_UPLOAD_BYTES / 1_000_000
const failed = computed(() =>
  uploads.value.flatMap((upload) =>
    upload.state.status === 'failed' ? [{ upload, reason: upload.state.reason }] : []
  )
)
const retryable = computed(() => failed.value.filter(({ upload }) => canRetry(upload)))
</script>

<template>
  <section
    v-if="uploads.length"
    class="border-line bg-paper fixed right-3 bottom-20 z-30 max-h-[45dvh] w-[min(24rem,calc(100%-1.5rem))] space-y-3 overflow-auto rounded-2xl border-2 p-4 shadow-2xl"
  >
    <label v-if="active.length" class="block">
      <span class="block font-semibold" role="status">
        {{ $t('admin.uploading', { done, total }) }}
      </span>
      <progress :value="progress" class="accent-bloom h-3 w-full" />
      <span class="text-muted block text-sm">{{ $t('admin.keepOpen') }}</span>
    </label>
    <template v-if="failed.length">
      <h2 class="text-base font-semibold" role="alert">{{ $t('admin.failed') }}</h2>
      <ul class="space-y-3">
        <li v-for="{ upload, reason } of failed" :key="upload.id">
          <p class="text-bloom font-semibold break-words">
            {{ $t(`upload.${reason}`, { name: upload.file.name, limit: LIMIT }) }}
          </p>
          <div class="mt-1 flex flex-wrap gap-2">
            <button
              v-if="canRetry(upload)"
              type="button"
              class="btn btn-primary"
              @click="retry(upload.id)"
            >
              {{ $t('album.retry') }}
            </button>
            <button type="button" class="btn btn-secondary" @click="dismiss(upload.id)">
              {{ $t('album.dismiss') }}
            </button>
          </div>
        </li>
      </ul>
      <div v-if="failed.length > 1" class="border-line flex flex-wrap gap-2 border-t pt-3">
        <button
          v-if="retryable.length > 1"
          type="button"
          class="btn btn-primary"
          @click="retryable.forEach(({ upload }) => retry(upload.id))"
        >
          {{ $t('album.retryAll') }}
        </button>
        <button
          type="button"
          class="btn btn-secondary"
          @click="failed.forEach(({ upload }) => dismiss(upload.id))"
        >
          {{ $t('album.dismissAll') }}
        </button>
      </div>
    </template>
  </section>
</template>
