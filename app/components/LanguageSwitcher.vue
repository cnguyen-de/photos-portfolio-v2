<script setup lang="ts">
const { locale, locales, setLocale } = useI18n()
</script>

<template>
  <ul class="flex" :aria-label="$t('nav.language')">
    <li v-for="item of locales" :key="item.code">
      <button
        type="button"
        :lang="item.code"
        :title="item.name"
        :aria-label="item.name"
        :aria-current="item.code === locale ? 'true' : undefined"
        class="hover:bg-soft flex h-10 w-10 items-center justify-center rounded-lg uppercase"
        :class="item.code === locale ? 'font-semibold' : 'text-muted'"
        @click="setLocale(item.code)"
      >
        <span :class="{ 'brush-line': item.code === locale }">{{ item.code }}</span>
      </button>
    </li>
  </ul>
</template>
