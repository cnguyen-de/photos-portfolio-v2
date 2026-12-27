import type { AlbumSummaryDto } from '#shared/types/api'

/** `own` is the order that the owner has arranged. */
export const ALBUM_SORTS = ['own', 'newest', 'updated', 'name'] as const
export type AlbumSort = (typeof ALBUM_SORTS)[number]

export function sortAlbums(albums: AlbumSummaryDto[], sort: AlbumSort, locale: string) {
  if (sort === 'own') return albums
  const { compare } = new Intl.Collator(locale, { numeric: true })
  return albums.toSorted((a, b) => {
    if (sort === 'newest') return b.createdAt - a.createdAt
    if (sort === 'updated') return b.updatedAt - a.updatedAt
    return compare(a.title, b.title)
  })
}
