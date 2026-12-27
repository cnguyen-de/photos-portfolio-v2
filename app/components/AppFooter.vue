<script setup lang="ts">
const { isAdmin } = useAdminTools()
</script>

<template>
  <footer
    class="bg-night before:bg-night relative mt-20 text-white before:absolute before:-top-6 before:right-[-4%] before:left-[-4%] before:h-14 before:[mask:var(--stroke)_center/100%_100%_no-repeat] [&_:focus-visible]:outline-white"
    :class="{ 'pb-20': isAdmin }"
  >
    <div class="page relative flex flex-wrap items-center gap-x-10 gap-y-4 pt-8 pb-6">
      <img src="/logo.png" alt="" width="427" height="127" class="mr-auto h-12 w-auto" />
      <NuxtLink to="/imprint" class="link">{{ $t('legal.imprint') }}</NuxtLink>
      <NuxtLink to="/privacy-policy" class="link">{{ $t('legal.privacy') }}</NuxtLink>
      <NuxtLink to="/terms-of-service" class="link">{{ $t('legal.terms') }}</NuxtLink>
      <NuxtLink to="/login" class="link" :class="{ 'sm:hidden': isAdmin }">
        {{ $t(isAdmin ? 'user.logout' : 'user.owner') }}
      </NuxtLink>
    </div>
  </footer>
</template>
