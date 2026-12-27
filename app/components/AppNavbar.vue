<script setup lang="ts">
const route = useRoute()
const { loggedIn, user } = useUserSession()
const { tools } = useAdminTools()

// The About page exists, but stays out of the menu until it has a text.
const links = [
  { to: '/', label: 'nav.homepage' },
  { to: '/gallery', label: 'nav.gallery' },
  { to: '/albums', label: 'nav.album' },
]

const isCurrent = (path: string) => route.path === path || route.path.startsWith(`${path}/`)
</script>

<template>
  <header class="bg-paper z-30 [@media(min-height:600px)]:sticky [@media(min-height:600px)]:top-0">
    <div class="page flex flex-wrap items-center gap-x-3 py-2 sm:gap-x-6">
      <NuxtLink to="/" class="mr-auto py-1" :aria-label="$t('nav.homepage')">
        <img
          src="/logo.png"
          alt=""
          width="427"
          height="127"
          class="h-8 w-auto brightness-0 sm:h-10 dark:brightness-100"
        />
      </NuxtLink>
      <nav
        :aria-label="$t('nav.main')"
        class="order-last -mx-1 flex w-full flex-wrap gap-x-1 min-[900px]:order-none min-[900px]:mx-0 min-[900px]:w-auto min-[900px]:gap-x-4"
      >
        <NuxtLink
          v-for="link of links"
          :key="link.to"
          :to="link.to"
          :aria-current="isCurrent(link.to) ? 'page' : undefined"
          class="flex min-h-10 min-w-10 items-center px-2.5 text-base font-semibold sm:px-3.5"
        >
          <span
            class="brush-room mx-[-0.5em]"
            :class="
              isCurrent(link.to)
                ? 'brush italic'
                : 'decoration-2 underline-offset-8 hover:underline'
            "
          >
            {{ $t(link.label) }}
          </span>
        </NuxtLink>
      </nav>
      <div class="flex">
        <LazyLikeBell v-if="tools" />
        <ThemeSwitch />
        <LanguageSwitcher />
      </div>
      <NuxtLink v-if="loggedIn && user" to="/login" class="btn btn-secondary max-sm:hidden">
        <img
          v-if="user.picture"
          :src="user.picture"
          alt=""
          referrerpolicy="no-referrer"
          class="h-8 w-8 rounded-full object-cover"
        />
        <span class="max-w-36 truncate">{{ user.name }}</span>
      </NuxtLink>
    </div>
  </header>
</template>
