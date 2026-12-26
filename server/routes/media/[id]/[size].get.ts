import { z } from 'zod'
import { PHOTO_SIZES, type PhotoSize } from '../../../../shared/utils/media'

const params = z.object({
  id: z.uuid(),
  size: z.enum(Object.keys(PHOTO_SIZES) as [PhotoSize, ...PhotoSize[]]),
})

export default defineEventHandler(async (event) => {
  const parsed = params.safeParse(getRouterParams(event))
  if (!parsed.success) throw notFound()
  const file = await useBindings(event).PHOTOS.get(photoKey(parsed.data.id, parsed.data.size))
  if (!file) throw notFound()
  setHeaders(event, {
    'content-type': 'image/webp',
    'content-length': file.size,
    'cache-control': 'public, max-age=31536000, immutable',
  })
  return file.body
})
