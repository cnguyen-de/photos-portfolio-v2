<script setup lang="ts">
import type { LikeNewsDto } from '#shared/types/api'

const REFRESH_MS = 60_000

const { locale } = useI18n()
const { run } = useAdminAction()
const news = ref<LikeNewsDto>()
const open = ref(false)

const load = async () => (news.value = await $fetch<LikeNewsDto>('/api/admin/likes'))

/** Quietly, because the next try follows soon. */
const refresh = () => {
  if (document.visibilityState === 'visible' && !open.value) void load().catch(() => {})
}

let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  refresh()
  timer = setInterval(refresh, REFRESH_MS)
  document.addEventListener('visibilitychange', refresh)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', refresh)
})

async function show() {
  await run(async () => {
    const { unread, items } = await load()
    open.value = true
    const [latest] = items
    if (!unread || !latest) return
    const body = { until: latest.lastLikedAt }
    await $fetch('/api/admin/likes/seen', { method: 'POST', body })
    // what is new stays marked in the open list
    if (news.value) news.value.unread = 0
  })
}

const link = ({ photo, place }: LikeNewsDto['items'][number]) => ({
  path: { homepage: '/', gallery: '/gallery', album: `/albums/${place.slug}` }[place.kind],
  query: { photo: photo.id },
})

const UNITS = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
] as const

function timeAgo(at: number) {
  const seconds = Math.min(0, Math.round((at - Date.now()) / 1000))
  const [unit, size] = UNITS.find(([, length]) => -seconds >= length) ?? (['second', 1] as const)
  const format = new Intl.RelativeTimeFormat(locale.value, { numeric: 'auto' })
  return format.format(unit === 'second' ? 0 : Math.round(seconds / size), unit)
}
</script>

<template>
  <div>
    <button
      type="button"
      class="btn-icon relative"
      :aria-label="$t(news?.unread ? 'likes.openNew' : 'likes.open', { n: news?.unread ?? 0 })"
      @click="show"
    >
      <AppIcon name="bell" />
      <span
        v-if="news?.unread"
        aria-hidden="true"
        class="bg-bloom text-paper absolute top-0 right-0 min-w-5 rounded-full px-1 text-xs leading-5 font-semibold"
      >
        {{ news.unread > 99 ? '99+' : news.unread }}
      </span>
    </button>
    <BaseDialog v-if="open && news" :title="$t('likes.title')" @close="open = false">
      <p v-if="!news.items.length" class="text-muted">{{ $t('stats.none') }}</p>
      <ul v-else class="space-y-2">
        <li v-for="item of news.items" :key="item.photo.id">
          <NuxtLink
            :to="link(item)"
            class="bg-soft flex items-center gap-4 rounded-xl p-2 pr-4 hover:underline"
            :class="{ 'outline-bloom outline-2': item.newLikes }"
            @click="open = false"
          >
            <BlurImage
              :preview="item.photo.preview"
              :src="mediaUrl(item.photo.id, 'sm')"
              alt=""
              class="h-16 w-16 shrink-0 rounded-xl object-cover"
            />
            <span class="min-w-0 grow">
              <span class="block font-semibold">
                {{
                  item.newLikes
                    ? $t('likes.new', item.newLikes)
                    : $t('likes.total', item.photo.likes)
                }}
              </span>
              <span class="text-muted block truncate">{{ item.photo.name }}</span>
              <span class="text-muted block">{{ timeAgo(item.lastLikedAt) }}</span>
            </span>
          </NuxtLink>
        </li>
      </ul>
    </BaseDialog>
  </div>
</template>
