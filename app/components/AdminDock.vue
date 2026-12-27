<script setup lang="ts">
import type { Action } from '~/utils/action'

const props = defineProps<{ actions: Action[]; selected?: number }>()
const emit = defineEmits<{ clear: [] }>()

const { tools, setTools } = useAdminTools()
const showMore = ref(false)
const { t } = useI18n()
const buttons = computed(() => props.actions.filter((action) => !action.inMenu))
// the first button is always on screen, the others only where there is room for them
const menu = computed<Action[]>(() => [
  ...props.actions.filter((action) => action !== buttons.value[0]),
  { label: t('user.area'), icon: 'home', run: () => navigateTo('/login') },
  { label: t('admin.hide'), icon: 'eye', run: () => setTools(false) },
])
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex justify-center px-3">
    <button
      v-if="!tools"
      type="button"
      class="btn btn-secondary pointer-events-auto shadow-xl"
      @click="setTools(true)"
    >
      <AppIcon name="edit" />
      {{ $t('admin.show') }}
    </button>
    <div
      v-else
      role="toolbar"
      :aria-label="$t('admin.tools')"
      class="bg-night pointer-events-auto flex max-w-full items-center gap-1 rounded-xl p-1.5 text-white shadow-2xl ring-1 ring-white/20 [&_:focus-visible]:outline-offset-[-5px] [&_:focus-visible]:outline-white"
    >
      <button
        v-if="selected"
        type="button"
        class="flex min-h-10 items-center gap-2 rounded-lg px-4 font-semibold whitespace-nowrap hover:bg-white/15"
        :aria-label="$t('album.clearSelection')"
        @click="emit('clear')"
      >
        <AppIcon name="close" />
        <span class="min-[420px]:hidden">{{ selected }}</span>
        <span class="hidden min-[420px]:inline">{{ $t('album.selected', { n: selected }) }}</span>
      </button>
      <button
        v-for="(action, i) of buttons"
        :key="action.label"
        type="button"
        class="min-h-10 items-center gap-2 rounded-lg px-4 font-semibold whitespace-nowrap"
        :class="[
          i ? 'hidden lg:flex' : 'flex',
          action.danger && selected
            ? 'bg-bloom text-paper hover:bg-bloom-dark'
            : i
              ? 'hover:bg-white/15'
              : 'text-night bg-white hover:bg-white/85',
        ]"
        @click="action.run?.()"
      >
        <AppIcon :name="action.icon" />
        {{ action.label }}
      </button>
      <button
        type="button"
        class="flex min-h-10 min-w-10 shrink-0 items-center justify-center gap-2 rounded-lg font-semibold hover:bg-white/15 lg:px-4"
        :aria-label="$t('admin.more')"
        @click="showMore = true"
      >
        <AppIcon name="more" />
        <span class="max-lg:hidden">{{ $t('admin.more') }}</span>
      </button>
    </div>
    <ActionSheet
      v-if="showMore"
      class="pointer-events-auto"
      :title="$t('admin.tools')"
      :actions="menu"
      @close="showMore = false"
    />
  </div>
</template>
