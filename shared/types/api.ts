export type CollectionKind = 'homepage' | 'gallery' | 'album'

export interface PhotoDto {
  id: string
  name: string
  width: number
  height: number
  likes: number
  /** Whether the visitor making the request likes this photo. */
  liked: boolean
}

export interface CollectionDto {
  id: string
  kind: CollectionKind
  title: string
  description: string
  photos: PhotoDto[]
}

export interface AlbumSummaryDto {
  id: string
  title: string
  photoCount: number
  coverId: string | null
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
