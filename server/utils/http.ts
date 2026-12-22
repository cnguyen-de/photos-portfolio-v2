import { randomUUID } from 'node:crypto'
import type { H3Event } from 'h3'
import { z } from 'zod'

const VISITOR_COOKIE = 'visitor'
const uuid = z.uuid()

export const idsBody = z.object({ ids: z.array(z.string().min(1).max(100)).min(1).max(10_000) })

export const usePaths = () => dataPaths(useRuntimeConfig().dataDir)

export const notFound = () => createError({ statusCode: 404, statusMessage: 'Not found' })

export function readVisitor(event: H3Event) {
  return uuid.safeParse(getCookie(event, VISITOR_COOKIE)).data
}

/** The cookie holds a random id and is only set once a visitor likes something. */
export function ensureVisitor(event: H3Event) {
  const existing = readVisitor(event)
  if (existing) return existing
  const id = randomUUID()
  setCookie(event, VISITOR_COOKIE, id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: getRequestProtocol(event) === 'https',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  })
  return id
}

export function requireCollection(event: H3Event) {
  const collection = getCollection(useDb(), getRouterParam(event, 'id')!)
  if (!collection) throw notFound()
  return collection
}

export async function removeFiles(ids: string[]) {
  const paths = usePaths()
  await Promise.all(ids.map((id) => removePhotoFiles(paths, id)))
}
