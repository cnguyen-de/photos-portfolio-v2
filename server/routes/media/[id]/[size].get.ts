import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { z } from 'zod'
import { PHOTO_SIZES, type PhotoSize } from '../../../../shared/utils/media'

const params = z.object({
  id: z.uuid(),
  size: z.enum(Object.keys(PHOTO_SIZES) as [PhotoSize, ...PhotoSize[]]),
})

export default defineEventHandler(async (event) => {
  const parsed = params.safeParse(getRouterParams(event))
  if (!parsed.success) throw notFound()
  const file = photoFile(usePaths(), parsed.data.id, parsed.data.size)
  const info = await stat(file).catch(() => null)
  if (!info) throw notFound()
  setHeaders(event, {
    'content-type': 'image/webp',
    'content-length': info.size,
    'cache-control': 'public, max-age=31536000, immutable',
  })
  return sendStream(event, createReadStream(file))
})
