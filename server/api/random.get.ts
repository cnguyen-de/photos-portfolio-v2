import { z } from 'zod'

const query = z.object({ include: z.string().max(100).optional() })

export default defineEventHandler(async (event) => {
  const { include } = await getValidatedQuery(event, query.parse)
  return listRandom(useDb(event), readVisitor(event), { include })
})
