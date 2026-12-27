<script setup lang="ts">
defineProps<{ name: string }>()
const emit = defineEmits<{ logout: [] }>()

const { setTools } = useAdminTools()
const creating = ref(false)

const card =
  'border-line hover:border-ink hover:bg-soft flex h-full w-full items-center gap-4 rounded-xl border p-4 text-left'
const links = [
  { to: '/albums', icon: 'folder', title: 'nav.album', text: 'area.albums' },
  { to: '/?slideshow', icon: 'play', title: 'admin.editSlideshow', text: 'area.slideshow' },
  { to: '/gallery', icon: 'images', title: 'nav.gallery', text: 'area.gallery' },
] as const
</script>

<template>
  <div class="page max-w-4xl!">
    <div class="mb-8 flex flex-wrap items-end justify-between gap-4">
      <h1 class="page-title brush-line">{{ $t('user.hello', { name }) }}</h1>
      <button type="button" class="btn btn-secondary" @click="emit('logout')">
        {{ $t('user.logout') }}
      </button>
    </div>
    <ul class="grid gap-3 sm:grid-cols-2">
      <li>
        <button type="button" :class="card" @click="creating = true">
          <AppIcon name="plus" class="h-7! w-7!" />
          <span>
            <span class="block text-lg font-semibold">{{ $t('album.newAlbum') }}</span>
            <span class="text-muted block">{{ $t('area.newAlbum') }}</span>
          </span>
        </button>
      </li>
      <li v-for="{ to, icon, title, text } of links" :key="to">
        <!-- whoever comes from here wants to edit, also after looking at the site as a visitor -->
        <NuxtLink :to :class="card" @click="setTools(true)">
          <AppIcon :name="icon" class="h-7! w-7!" />
          <span>
            <span class="block text-lg font-semibold">{{ $t(title) }}</span>
            <span class="text-muted block">{{ $t(text) }}</span>
          </span>
        </NuxtLink>
      </li>
    </ul>
    <section class="mt-10">
      <h2 class="mb-2 text-xl">{{ $t('area.tips') }}</h2>
      <ul class="list-disc space-y-1 pl-5">
        <li
          v-for="tip of ['area.tipSelect', 'area.tipSection', 'area.tipCover', 'area.tipDrop']"
          :key="tip"
        >
          {{ $t(tip) }}
        </li>
      </ul>
    </section>
    <section class="mt-10">
      <h2 class="mb-4 text-xl">{{ $t('admin.stats') }}</h2>
      <StatsPanel />
    </section>
    <AlbumDialog
      v-if="creating"
      @saved="({ slug }) => (setTools(true), navigateTo(`/albums/${slug}`))"
      @close="creating = false"
    />
  </div>
</template>
