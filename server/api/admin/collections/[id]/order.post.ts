import { z } from 'zod'

/** `move` puts some of the photos into another section, or with `null` into none. */
const body = idsBody.extend({
  move: idsBody.extend({ sectionId: z.uuid().nullable() }).optional(),
})

export default defineEventHandler(async (event) => {
  const { ids, move } = await readValidatedBody(event, body.parse)
  await setOrder(useDb(event), await requireCollection(event), ids, move)
  return { ok: true }
})
