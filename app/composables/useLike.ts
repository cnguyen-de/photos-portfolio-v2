import type { LikeDto, PhotoDto } from '#shared/types/api'

const pending = new Set<string>()
// One at a time: the first response sets the visitor cookie that later likes must send.
let queue: Promise<unknown> = Promise.resolve()

export function useLike() {
  const { t } = useI18n()
  const { toast } = useToast()

  async function toggle(photo: PhotoDto) {
    if (pending.has(photo.id)) return
    pending.add(photo.id)
    const { liked, likes } = photo
    photo.liked = !liked
    photo.likes = likes + (liked ? -1 : 1)
    try {
      const request = queue.then(() =>
        $fetch<LikeDto>(`/api/photos/${photo.id}/like`, { method: liked ? 'DELETE' : 'PUT' })
      )
      queue = request.catch(() => {})
      const result = await request
      Object.assign(photo, result)
    } catch {
      Object.assign(photo, { liked, likes })
      toast(t('photo.likeFailed'))
    } finally {
      pending.delete(photo.id)
    }
  }

  return { toggle }
}
