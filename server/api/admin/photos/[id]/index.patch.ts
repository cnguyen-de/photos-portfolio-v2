import { z } from 'zod'

const body = z.object({ description: z.string().trim().max(5000) })

export default defineEventHandler(async (event) => {
  const patch = await readValidatedBody(event, body.parse)
  if (!(await updatePhoto(useDb(event), getRouterParam(event, 'id')!, patch))) throw notFound()
  return { ok: true }
})
