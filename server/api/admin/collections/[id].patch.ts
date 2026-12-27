import { z } from 'zod'

const body = textBody
  .extend({ coverId: z.uuid() })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0)

export default defineEventHandler(async (event) => {
  const patch = await readValidatedBody(event, body.parse)
  if (!(await updateAlbum(useDb(event), routeId(event), patch))) throw notFound()
  return { ok: true }
})
