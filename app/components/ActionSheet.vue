<script setup lang="ts">
import type { Action } from '~/utils/action'

defineProps<{ title: string; actions: Action[] }>()
const emit = defineEmits<{ close: [] }>()

function choose(action: Action) {
  emit('close')
  action.run?.()
}
</script>

<template>
  <BaseDialog :title="title" @close="emit('close')">
    <slot />
    <ul class="grid gap-2 sm:grid-cols-2">
      <li v-for="action of actions" :key="action.label">
        <component
          :is="action.href ? 'a' : 'button'"
          :type="action.href ? undefined : 'button'"
          :href="action.href"
          class="hover:bg-soft flex min-h-11 w-full items-center gap-4 rounded-xl px-4 py-2 text-left text-base font-semibold"
          :class="{ 'text-bloom': action.danger }"
          @click="choose(action)"
        >
          <AppIcon :name="action.icon" />
          {{ action.label }}
        </component>
      </li>
    </ul>
  </BaseDialog>
</template>
