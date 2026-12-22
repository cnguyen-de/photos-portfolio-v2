import type { H3Event } from 'h3'

const allowLike = createRateLimiter(60, 60_000)

export function handleLike(event: H3Event, liked: boolean) {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  if (!allowLike(ip)) throw createError({ statusCode: 429, statusMessage: 'Too many likes' })
  const result = setLike(useDb(), getRouterParam(event, 'id')!, ensureVisitor(event), liked)
  if (!result) throw notFound()
  return result
}
