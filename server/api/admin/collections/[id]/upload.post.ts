import { z } from 'zod'

const query = z.object({ name: z.string().min(1).max(300) })

/** One image per request, sent as the raw body, so the browser can report progress per file. */
export default defineEventHandler(async (event) => {
  const { name } = await getValidatedQuery(event, query.parse)
  const collection = requireCollection(event)
  const maxBytes = useRuntimeConfig(event).maxUploadMb * 1024 * 1024
  const length = Number(getHeader(event, 'content-length'))
  if (!length) throw createError({ statusCode: 411, statusMessage: 'Length required' })
  if (length > maxBytes) throw createError({ statusCode: 413, statusMessage: 'Photo too large' })
  const bytes = await readRawBody(event, false)
  if (!bytes?.length) throw createError({ statusCode: 400, statusMessage: 'Empty upload' })

  const db = useDb()
  const stored = await storePhotoFiles(usePaths(), bytes).catch((error) => {
    if (!(error instanceof InvalidImageError)) throw error
    throw createError({ statusCode: 415, statusMessage: 'Not a readable image' })
  })
  try {
    db.transaction(() => {
      insertPhoto(db, { ...stored, name })
      addPhotos(db, collection.id, [stored.id])
    })
  } catch (error) {
    await removeFiles([stored.id])
    throw error
  }
  setResponseStatus(event, 201)
  return { id: stored.id }
})
