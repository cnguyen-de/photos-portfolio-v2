import type { H3Event } from 'h3'
import { z } from 'zod'
import type { CollectionKind } from '../../shared/types/api'
import { YEAR } from '../../shared/utils/time'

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

export const readIds = async (event: H3Event) => (await readValidatedBody(event, idsBody.parse)).ids

/** The `[id]` in the address of a route. */
export const routeId = (event: H3Event) => getRouterParam(event, 'id')!

export const notFound = () => createError({ statusCode: 404, statusMessage: 'Not found' })

export async function isAdmin(event: H3Event) {
  // reading the session of someone without one would give them a cookie
  if (!getCookie(event, 'nuxt-auth-session')) return false
  const { user } = await getUserSession(event)
  return Boolean(user && isAdminEmail(user.email, useRuntimeConfig(event).adminEmails))
}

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
    maxAge: YEAR,
  })
  return id
}

async function requireKind(event: H3Event, allowed?: CollectionKind) {
  const id = routeId(event)
  const kind = await findKind(useDb(event), id)
  if (!kind || (allowed && kind !== allowed)) throw notFound()
  return id
}

export const requireCollection = (event: H3Event) => requireKind(event)

/** New photos always start in an album. The homepage and gallery choose from those. */
export const requireAlbum = (event: H3Event) => requireKind(event, 'album')
