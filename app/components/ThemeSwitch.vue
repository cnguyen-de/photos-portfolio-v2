<script setup lang="ts">
const { dark, toggle } = useTheme()
</script>

<template>
  <button
    type="button"
    class="btn-icon"
    :aria-pressed="dark"
    :aria-label="$t('nav.dark')"
    :title="$t('nav.dark')"
    @click="toggle"
  >
    <AppIcon :name="dark ? 'sun' : 'moon'" />
  </button>
</template>
