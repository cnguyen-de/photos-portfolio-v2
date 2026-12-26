<script setup lang="ts">
const { isAdmin } = useAdminTools()
useSiteHead()

useNuxtApp().hook('page:view-transition:start', (transition) => {
  void transition.finished.finally(() => nameForMorph(null))
})
const fade = 'startViewTransition' in document ? false : { name: 'fade', mode: 'out-in' as const }
</script>

<template>
  <div class="flex min-h-dvh flex-col overflow-x-clip font-sans antialiased">
    <a
      href="#content"
      class="btn btn-primary fixed top-2 left-2 z-50 not-focus:pointer-events-none not-focus:opacity-0"
    >
      {{ $t('nav.skip') }}
    </a>
    <AppNavbar />
    <main id="content" tabindex="-1" class="grow pt-3 outline-none sm:pt-6">
      <NuxtPage :transition="fade" />
    </main>
    <AppFooter />
    <LazyUploadTray v-if="isAdmin" />
    <ToastList />
  </div>
</template>
