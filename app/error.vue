<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()

const { t, locale } = useI18n()
const message = computed(() =>
  t(props.error.statusCode === 404 ? 'common.notFound' : 'common.error')
)

useHead({ htmlAttrs: { lang: locale } })
useSeoMeta({ title: () => message.value })
</script>

<template>
  <main
    class="flex min-h-dvh flex-col items-center justify-center gap-6 p-4 text-center font-sans antialiased"
  >
    <h1 class="text-xl">{{ message }}</h1>
    <button type="button" class="btn btn-primary" @click="clearError({ redirect: '/' })">
      {{ $t('common.home') }}
    </button>
  </main>
</template>
