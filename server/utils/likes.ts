import type { H3Event } from 'h3'
import type { PhotoDto } from '../../shared/types/api'

/** A home has a whole IPv6 network of its own, so only the first half of the address counts. */
export function addressKey(address: string) {
  if (!address.includes(':')) return address
  const [start = '', end] = address.split('::')
  const groups = start.split(':').filter(Boolean)
  const after = end?.split(':').filter(Boolean) ?? []
  if (end !== undefined) groups.push(...Array(8 - groups.length - after.length).fill('0'), ...after)
  return groups
    .slice(0, 4)
    .map((group) => parseInt(group, 16).toString(16))
    .join(':')
}

/**
 * Whoever sends no cookie counts as a new visitor, so the address limits how many likes can be made
 * up: in total, and more strictly for one photo.
 */
async function isTooFast(event: H3Event, photoId: string, liked: boolean) {
  const { LIKE_LIMIT, PHOTO_LIKE_LIMIT } = useBindings(event)
  const address = addressKey(getHeader(event, 'cf-connecting-ip') ?? 'unknown')
  if (!(await LIKE_LIMIT.limit({ key: address })).success) return true
  return liked && !(await PHOTO_LIKE_LIMIT.limit({ key: `${address} ${photoId}` })).success
}

export async function handleLike(event: H3Event, liked: boolean) {
  const id = routeId(event)
  if (await isTooFast(event, id, liked)) {
    throw createError({ statusCode: 429, statusMessage: 'Too many likes' })
  }
  const result = await setLike(useDb(event), id, ensureVisitor(event), liked)
  if (!result) throw notFound()
  return result
}

/** Without them the photos can still be shown. */
export async function addOwnLikes<T extends PhotoDto>(event: H3Event, photos: T[]) {
  const visitor = readVisitor(event)
  if (!visitor || !photos.length) return photos
  return withOwnLikes(useDb(event), photos, visitor).catch((error) => {
    console.error('Own likes are missing', error)
    return photos
  })
}
