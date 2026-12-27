import { z } from 'zod'

const body = idsBody.extend({ sectionId: z.uuid().optional() })

export default defineEventHandler(async (event) => {
  const { ids, sectionId } = await readValidatedBody(event, body.parse)
  await addPhotos(useDb(event), await requireCollection(event), ids, sectionId)
  return { ok: true }
})
