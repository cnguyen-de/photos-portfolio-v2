<script setup lang="ts">
const { uploads, retry, dismiss } = useUploads()
const LIMIT = MAX_UPLOAD_BYTES / 1_000_000
const active = computed(() => uploads.value.filter((item) => item.state.status !== 'failed'))
</script>

<template>
  <section
    v-if="uploads.length"
    role="status"
    class="border-line fixed right-3 bottom-20 z-30 max-h-[45dvh] w-[min(24rem,calc(100%-1.5rem))] bg-paper overflow-auto rounded-2xl border-2 p-4 shadow-2xl"
  >
    <h2 class="text-base font-semibold">
      {{ active.length ? $t('admin.uploading', active.length) : $t('admin.failed') }}
    </h2>
    <ul class="mt-2 space-y-3">
      <li v-for="upload of uploads" :key="upload.id">
        <template v-if="upload.state.status === 'failed'">
          <p class="text-bloom font-semibold break-words">
            {{ $t(`upload.${upload.state.reason}`, { name: upload.file.name, limit: LIMIT }) }}
          </p>
          <div class="mt-1 flex flex-wrap gap-2">
            <button
              v-if="['offline', 'other'].includes(upload.state.reason)"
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
        </template>
        <label v-else class="block">
          <span class="block truncate">{{ upload.file.name }}</span>
          <progress
            :value="upload.state.status === 'uploading' ? upload.state.progress : 0"
            max="100"
            class="accent-bloom h-3 w-full"
          />
        </label>
      </li>
    </ul>
  </section>
</template>
