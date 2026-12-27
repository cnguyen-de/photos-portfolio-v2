<script setup lang="ts">
// Old links to the terms of use end up here too.
definePageMeta({ alias: ['/impressum', '/terms-of-service'] })

const { t } = useI18n()
useSeoMeta({ title: () => t('legal.imprint'), robots: 'noindex' })

const email = operatorEmail()
const details = computed(() => [
  { label: t('imprint.company'), value: OPERATOR.name },
  { label: t('imprint.address'), value: operatorAddress() },
  { label: t('imprint.director'), value: OPERATOR.director },
  { label: t('imprint.email'), value: email, href: `mailto:${email}` },
  { label: t('imprint.register'), value: OPERATOR.register },
  { label: t('imprint.vat'), value: OPERATOR.vat },
])
</script>

<template>
  <LegalText :title="$t('legal.imprint')">
    <p>{{ $t('imprint.intro') }}</p>
    <dl class="grid gap-x-6 sm:grid-cols-[auto_1fr]">
      <template v-for="{ label, value, href } of details" :key="label">
        <dt class="text-muted max-sm:mt-2">{{ label }}</dt>
        <!-- Names and addresses stay as they are in the register. -->
        <dd lang="de" class="wrap-anywhere">
          <a v-if="href" :href>{{ value }}</a>
          <template v-else>{{ value }}</template>
        </dd>
      </template>
    </dl>
    <section>
      <h2 class="tracking-normal">{{ $t('imprint.photosTitle') }}</h2>
      <p>{{ $t('imprint.photos') }}</p>
    </section>
  </LegalText>
</template>
