import { z } from 'zod'

const body = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).default(''),
})

export default defineEventHandler(async (event) => {
  const { title, description } = await readValidatedBody(event, body.parse)
  setResponseStatus(event, 201)
  return createAlbum(useDb(event), title, description)
})
