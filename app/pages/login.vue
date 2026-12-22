<script setup lang="ts">
const { t } = useI18n()
const route = useRoute()
const { toast } = useToast()
const { loggedIn, user, fetch: fetchSession } = useUserSession()
const { data: config } = await useFetch<{ google: boolean }>('/api/auth/config')

useSeoMeta({ title: () => t('user.login') })

const errorKey = computed(() => {
  const value = route.query.error
  return value === 'notAdmin' || value === 'loginFailed' ? `user.${value}` : undefined
})

async function logout() {
  try {
    await $fetch('/api/auth/logout', { method: 'POST' })
    await fetchSession()
  } catch {
    toast(t('common.error'))
  }
}
</script>

<template>
  <div class="page">
    <div class="flex w-full justify-center">
      <div
        class="flex min-h-80 w-full flex-col items-center justify-center p-4 text-center max-w-2xl"
      >
        <template v-if="loggedIn && user">
          <h1 class="mb-2 text-xl tracking-wide md:mb-12 xl:text-3xl">{{ $t('user.welcome') }}</h1>
          <div
            class="flex flex-col items-center justify-center p-4 text-base md:flex-row md:text-xl"
          >
            <img
              v-if="user.picture"
              :src="user.picture"
              alt=""
              referrerpolicy="no-referrer"
              class="m-4 h-24 w-24 rounded-full object-cover ring-2 ring-white"
            />
            {{ user.name }}
          </div>
          <div class="flex flex-wrap justify-center gap-2 text-base md:text-lg">
            <NuxtLink to="/" class="btn btn-primary">{{ $t('nav.homepage') }} </NuxtLink>
            <button type="button" class="btn btn-secondary" @click="logout">
              {{ $t('user.logout') }}
            </button>
          </div>
        </template>

        <template v-else>
          <h1 class="text-2xl">{{ $t('user.notLoggedIn') }}</h1>
          <p v-if="errorKey" role="alert" class="mt-4 text-bloom">{{ $t(errorKey) }}</p>
          <p v-if="config?.google === false" class="mt-4 text-muted">
            {{ $t('user.notConfigured') }}
          </p>
          <a v-else href="/auth/google" class="btn btn-secondary mt-6 text-base">
            <svg class="mr-2 h-4 w-4" viewBox="0 0 533.5 544.3" aria-hidden="true">
              <path
                d="M533.5 278.4c0-18.5-1.5-37.1-4.7-55.3H272.1v104.8h147c-6.1 33.8-25.7 63.7-54.4 82.7v68h87.7c51.5-47.4 81.1-117.4 81.1-200.2z"
                fill="#4285f4"
              />
              <path
                d="M272.1 544.3c73.4 0 135.3-24.1 180.4-65.7l-87.7-68c-24.4 16.6-55.9 26-92.6 26-71 0-131.2-47.9-152.8-112.3H28.9v70.1c46.2 91.9 140.3 149.9 243.2 149.9z"
                fill="#34a853"
              />
              <path
                d="M119.3 324.3c-11.4-33.8-11.4-70.4 0-104.2V150H28.9c-38.6 76.9-38.6 167.5 0 244.4l90.4-70.1z"
                fill="#fbbc04"
              />
              <path
                d="M272.1 107.7c38.8-.6 76.3 14 104.4 40.8l77.7-77.7C405 24.6 339.7-.8 272.1 0 169.2 0 75.1 58 28.9 150l90.4 70.1c21.5-64.5 81.8-112.4 152.8-112.4z"
                fill="#ea4335"
              />
            </svg>
            {{ $t('user.loginWith') }} Google
          </a>
        </template>
      </div>
    </div>
  </div>
</template>
