export type CollectionKind = 'homepage' | 'gallery' | 'album'

export interface PhotoDto {
  id: string
  name: string
  width: number
  height: number
  description: string
  likes: number
  /** Whether the visitor making the request likes this photo. */
  liked: boolean
  /** The albums that show the photo. */
  albums: { slug: string; title: string }[]
}

export interface SectionDto {
  id: string
  title: string
  description: string
}

export interface CollectionDto {
  id: string
  slug: string
  kind: CollectionKind
  title: string
  description: string
  /** The photo that was chosen as the cover. Without one the first photo is the cover. */
  coverId: string | null
  /** Parts of an album, in their order. The homepage and gallery have none. */
  sections: SectionDto[]
  /** In the order on the page: first those without a section, then section by section. */
  photos: (PhotoDto & { sectionId: string | null })[]
}

export interface AlbumSummaryDto {
  id: string
  slug: string
  title: string
  photoCount: number
  coverId: string | null
  createdAt: number
  /** When photos were last added, or its texts or cover last changed. */
  updatedAt: number
}

export interface LikeDto {
  likes: number
  liked: boolean
}

export interface PhotoInfoDto {
  name: string
  addedAt: number
  usedIn: { id: string; kind: CollectionKind; title: string }[]
}

export interface StatsDto {
  photos: number
  albums: number
  likes: number
  likesThisWeek: number
  top: PhotoDto[]
}

export interface LikeNewsDto {
  /** How many photos have likes that this admin has not seen yet. */
  unread: number
  /** The photos that were liked last. */
  items: {
    photo: PhotoDto
    lastLikedAt: number
    newLikes: number
    /** A place that shows the photo. */
    place: { kind: CollectionKind; slug: string }
  }[]
}
