<script setup lang="ts">
const { isAdmin } = useAdminTools()
</script>

<template>
  <footer
    class="bg-night before:bg-night relative mt-20 text-white before:absolute before:-top-6 before:right-[-4%] before:left-[-4%] before:h-14 before:[mask:var(--stroke)_center/100%_100%_no-repeat] [&_:focus-visible]:outline-white"
    :class="{ 'pb-20': isAdmin }"
  >
    <div class="page relative flex flex-wrap items-center gap-x-6 gap-y-2 pt-7 pb-5 text-sm">
      <img src="/logo.png" alt="" width="427" height="127" class="mr-auto h-9 w-auto" />
      <NuxtLink to="/imprint" class="link font-normal! no-underline! hover:underline!">{{
        $t('legal.imprint')
      }}</NuxtLink>
      <NuxtLink to="/privacy-policy" class="link font-normal! no-underline! hover:underline!">{{
        $t('legal.privacy')
      }}</NuxtLink>
      <NuxtLink
        to="/login"
        class="link font-normal! no-underline! hover:underline!"
        :class="{ 'sm:hidden': isAdmin }"
      >
        {{ $t(isAdmin ? 'user.logout' : 'user.owner') }}
      </NuxtLink>
    </div>
  </footer>
</template>
