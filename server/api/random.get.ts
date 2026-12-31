import { z } from 'zod'

const query = z.object({ include: z.string().max(100).optional() })

export default defineEventHandler(async (event) => {
  const { include } = await getValidatedQuery(event, query.parse)
  const load = () => listOutsideGallery(useDb(event))
  const photos = (await isAdmin(event)) ? await load() : await forVisitors(event, 'random', load)
  return addOwnLikes(event, pickRandom(photos ?? [], { include }))
})
