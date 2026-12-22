import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const info = getPhotoInfo(useDb(), id)
  if (!info) throw notFound()
  const file = originalFile(usePaths(), id)
  setHeaders(event, {
    'content-type': 'application/octet-stream',
    'content-length': (await stat(file)).size,
    'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(info.name)}`,
  })
  return sendStream(event, createReadStream(file))
})
