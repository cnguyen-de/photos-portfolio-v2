import { z } from 'zod'

const body = z.object({ until: z.int().positive() })

export default defineEventHandler(async (event) => {
  const { until } = await readValidatedBody(event, body.parse)
  const { user } = await requireUserSession(event)
  await markLikesSeen(useDb(event), user.email, until)
  return { ok: true }
})
