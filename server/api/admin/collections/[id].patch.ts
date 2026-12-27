import { z } from 'zod'

const body = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(5000),
    coverId: z.uuid(),
  })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0)

export default defineEventHandler(async (event) => {
  const patch = await readValidatedBody(event, body.parse)
  if (!(await updateAlbum(useDb(event), getRouterParam(event, 'id')!, patch))) throw notFound()
  return { ok: true }
})
