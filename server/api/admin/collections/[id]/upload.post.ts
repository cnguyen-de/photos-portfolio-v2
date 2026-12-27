import { z } from 'zod'
import { MAX_UPLOAD_BYTES } from '../../../../../shared/utils/media'

const query = z.object({ name: z.string().min(1).max(300), section: z.uuid().optional() })

/** One image per request, sent as the raw body, so the browser can report progress per file. */
export default defineEventHandler(async (event) => {
  const { name, section } = await getValidatedQuery(event, query.parse)
  const collectionId = await requireAlbum(event)
  const bytes = await readRawBody(event, false)
  if (!bytes?.length) throw createError({ statusCode: 400, statusMessage: 'Empty upload' })
  if (bytes.length > MAX_UPLOAD_BYTES) {
    throw createError({ statusCode: 413, statusMessage: 'Photo too large' })
  }

  const store = useBindings(event)
  const stored = await storePhotoFiles(store, bytes).catch((error) => {
    if (!(error instanceof InvalidImageError)) throw error
    throw createError({ statusCode: 415, statusMessage: 'Not a readable image' })
  })
  try {
    await addNewPhoto(useDb(event), collectionId, { ...stored, name }, section)
  } catch (error) {
    await removePhotoFiles(store, [stored.id])
    throw error
  }
  setResponseStatus(event, 201)
  return { id: stored.id }
})
