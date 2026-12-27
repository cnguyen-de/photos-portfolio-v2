<script setup lang="ts">
definePageMeta({ alias: '/datenschutz' })

const { t, locale } = useI18n()
useSeoMeta({ title: () => t('legal.privacy') })

const sections = computed(() => PRIVACY[locale.value])
const updated = computed(() => PRIVACY_DATE.toLocaleDateString(locale.value, { dateStyle: 'long' }))
const email = operatorEmail()
</script>

<template>
  <LegalText :title="$t('legal.privacy')">
    <section v-for="{ title, text } of sections" :key="title">
      <h2 class="tracking-normal">{{ title }}</h2>
      <p>{{ text }}</p>
    </section>
    <section>
      <h2 class="tracking-normal">{{ $t('legal.responsible') }}</h2>
      <p class="wrap-anywhere">
        {{ OPERATOR.name }}, {{ operatorAddress() }}, <a :href="`mailto:${email}`">{{ email }}</a>
      </p>
    </section>
    <p class="text-muted">{{ $t('legal.updated', { date: updated }) }}</p>
  </LegalText>
</template>
