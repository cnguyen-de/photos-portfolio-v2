import type { H3Event } from 'h3'

export async function handleLike(event: H3Event, liked: boolean) {
  const key = getHeader(event, 'cf-connecting-ip') ?? 'unknown'
  const { success } = await useBindings(event).LIKE_LIMIT.limit({ key })
  if (!success) throw createError({ statusCode: 429, statusMessage: 'Too many likes' })
  const id = getRouterParam(event, 'id')!
  const result = await setLike(useDb(event), id, ensureVisitor(event), liked)
  if (!result) throw notFound()
  return result
}
