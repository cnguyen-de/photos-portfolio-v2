<script setup lang="ts">
import type { PhotoDto } from '#shared/types/api'

defineProps<{ photo: PhotoDto; labelled?: boolean; onPhoto?: boolean }>()

const { toggle } = useLike()
const countId = useId()
</script>

<template>
  <button
    type="button"
    class="flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-md px-2.5 font-semibold text-white transition-colors"
    :class="onPhoto ? 'bg-black/60 hover:bg-black/80' : 'hover:bg-white/15'"
    :aria-label="$t(photo.liked ? 'photo.unlike' : 'photo.like')"
    :aria-describedby="countId"
    @click="toggle(photo)"
  >
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      class="h-5 w-5"
      :class="
        photo.liked
          ? 'animate-[pop_0.3s_ease-out] fill-[#ff6fa3] stroke-[#ff6fa3]'
          : 'fill-none stroke-white'
      "
      stroke-width="2.25"
      stroke-linejoin="round"
    >
      <path
        d="M12 20.5S3.5 15.4 3.5 9.2A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.5 2.8c0 6.2-8.5 11.3-8.5 11.3z"
      />
    </svg>
    <span v-if="labelled" class="max-sm:sr-only">{{ $t('photo.likeShort') }}</span>
    <span :id="countId" class="tabular-nums" :class="{ 'sr-only': onPhoto && !photo.likes }">{{
      photo.likes
    }}</span>
  </button>
</template>
