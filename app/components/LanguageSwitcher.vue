<script setup lang="ts">
const { locale, locales, setLocale } = useI18n()
</script>

<template>
  <!-- Real links, so a choice made before the page has finished loading counts too. -->
  <ul class="flex" :aria-label="$t('nav.language')">
    <li v-for="item of locales" :key="item.code">
      <a
        :href="`/language/${item.code}`"
        :lang="item.code"
        :title="item.name"
        :aria-label="item.name"
        :aria-current="item.code === locale ? 'true' : undefined"
        class="hover:bg-soft flex h-10 w-10 items-center justify-center rounded-lg uppercase"
        :class="item.code === locale ? 'font-semibold' : 'text-muted'"
        @click.prevent="setLocale(item.code)"
      >
        <span :class="{ 'brush-line': item.code === locale }">{{ item.code }}</span>
      </a>
    </li>
  </ul>
</template>
