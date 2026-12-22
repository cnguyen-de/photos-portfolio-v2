<script setup lang="ts">
import type { CollectionDto } from '#shared/types/api'

const { t } = useI18n()
useSeoMeta({ title: () => t('nav.about') })

const { data } = await useFetch<CollectionDto>('/api/collections/homepage')
const photo = computed(() => data.value?.photos[0])
</script>

<template>
  <div class="page grid items-center gap-10 lg:grid-cols-2">
    <div>
      <h1 class="page-title brush-line">{{ $t('nav.about') }}</h1>
      <div class="mt-8 flex flex-wrap gap-3">
        <NuxtLink to="/gallery" class="btn btn-primary text-base">{{ $t('nav.gallery') }}</NuxtLink>
        <NuxtLink to="/albums" class="btn btn-secondary text-base">{{ $t('nav.album') }}</NuxtLink>
      </div>
    </div>
    <div v-if="photo" class="brush-photo aspect-4/3">
      <PhotoImage
        :photo="photo"
        sizes="(min-width: 1024px) 50vw, 100vw"
        alt=""
        class="h-full w-full object-cover"
      />
    </div>
  </div>
</template>
