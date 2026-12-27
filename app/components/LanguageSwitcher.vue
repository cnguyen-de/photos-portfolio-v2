<script setup lang="ts">
const { locale, locales, setLocale } = useI18n()

const root = useTemplateRef('root')
const toggle = useTemplateRef('toggle')
const open = ref(false)
const listId = useId()
const current = computed(() => locales.value.find((item) => item.code === locale.value))

async function choose(code: typeof locale.value) {
  close()
  await setLocale(code)
}

function close() {
  open.value = false
  toggle.value?.focus()
}

function onEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  event.stopPropagation()
  close()
}

function onOutside(event: Event) {
  if (event.target instanceof Node && !root.value?.contains(event.target)) open.value = false
}
onMounted(() => {
  document.addEventListener('pointerdown', onOutside)
  document.addEventListener('focusin', onOutside)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onOutside)
  document.removeEventListener('focusin', onOutside)
})
</script>

<template>
  <!-- Escape only closes the menu here, and must not reach what else listens for it. -->
  <div ref="root" class="relative" v-on="open ? { keydown: onEscape } : {}">
    <button
      ref="toggle"
      type="button"
      class="hover:bg-soft flex h-10 items-center gap-1 rounded-md px-2 font-semibold uppercase"
      :aria-label="`${$t('nav.language')}: ${current?.name}`"
      :aria-expanded="open"
      :aria-controls="open ? listId : undefined"
      @click="open = !open"
    >
      {{ locale }}
      <AppIcon name="down" class="h-4! w-4! transition-transform" :class="{ 'rotate-180': open }" />
    </button>
    <ul
      v-if="open"
      :id="listId"
      class="border-line bg-paper absolute top-full right-0 z-10 mt-1 w-max rounded-xl border p-1 shadow-xl"
    >
      <li v-for="item of locales" :key="item.code">
        <button
          type="button"
          :lang="item.code"
          :aria-current="item.code === locale ? 'true' : undefined"
          class="hover:bg-soft flex min-h-10 w-full items-center justify-between gap-6 rounded-lg px-3 text-left"
          :class="{ 'font-semibold': item.code === locale }"
          @click="choose(item.code)"
        >
          {{ item.name }}
          <AppIcon v-if="item.code === locale" name="check" />
        </button>
      </li>
    </ul>
  </div>
</template>
