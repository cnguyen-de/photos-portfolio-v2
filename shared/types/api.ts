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

export interface CollectionDto {
  id: string
  slug: string
  kind: CollectionKind
  title: string
  description: string
  /** The photo that was chosen as the cover. Without one the first photo is the cover. */
  coverId: string | null
  photos: PhotoDto[]
}

export interface AlbumSummaryDto {
  id: string
  slug: string
  title: string
  photoCount: number
  coverId: string | null
  createdAt: number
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
