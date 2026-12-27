<script setup lang="ts">
const { toasts, dismiss } = useToast()
</script>

<template>
  <div
    aria-live="polite"
    class="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-2 px-4"
  >
    <TransitionGroup name="fade">
      <p
        v-for="item of toasts"
        :key="item.id"
        class="bg-ink text-paper flex flex-wrap items-center gap-x-5 rounded-2xl px-6 py-4 text-base font-semibold shadow-xl"
      >
        {{ item.text }}
        <NuxtLink
          v-if="item.link"
          :to="item.link.to"
          class="pointer-events-auto underline underline-offset-4"
          @click="dismiss(item.id)"
        >
          {{ item.link.label }}
        </NuxtLink>
      </p>
    </TransitionGroup>
  </div>
</template>
