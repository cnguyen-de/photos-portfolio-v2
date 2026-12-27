import type { H3Event } from 'h3'
import { z } from 'zod'

const VISITOR_COOKIE = 'visitor'
const uuid = z.uuid()

export const idList = z.array(z.string().min(1).max(100)).max(10_000)
export const idsBody = z.object({ ids: idList.min(1) })

/** The texts of an album or a section. */
export const textBody = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000),
})
export const newTextBody = textBody.extend({
  description: textBody.shape.description.default(''),
})

export const notFound = () => createError({ statusCode: 404, statusMessage: 'Not found' })

export function readVisitor(event: H3Event) {
  return uuid.safeParse(getCookie(event, VISITOR_COOKIE)).data
}

/** The cookie holds a random id and is only set once a visitor likes something. */
export function ensureVisitor(event: H3Event) {
  const existing = readVisitor(event)
  if (existing) return existing
  const id = crypto.randomUUID()
  setCookie(event, VISITOR_COOKIE, id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: getRequestProtocol(event) === 'https',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  })
  return id
}

export async function requireCollection(event: H3Event) {
  const id = getRouterParam(event, 'id')!
  if (!(await findKind(useDb(event), id))) throw notFound()
  return id
}

/** New photos always start in an album. The homepage and gallery choose from those. */
export async function requireAlbum(event: H3Event) {
  const id = getRouterParam(event, 'id')!
  if ((await findKind(useDb(event), id)) !== 'album') throw notFound()
  return id
}
