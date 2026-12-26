export const PHOTO_SIZES = { sm: 640, md: 1280, lg: 2400 } as const
/** The most that Cloudflare Images accepts for one photo. */
export const MAX_UPLOAD_BYTES = 20_000_000

/** What Cloudflare Images can read. */
export const UPLOAD_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/heic',
  'image/heif',
]

export type PhotoSize = keyof typeof PHOTO_SIZES

export const mediaUrl = (photoId: string, size: PhotoSize) => `/media/${photoId}/${size}`

export const mediaSrcset = (photo: { id: string; width: number; height: number }) => {
  const longest = Math.max(photo.width, photo.height)
  const byWidth = new Map<number, PhotoSize>()
  for (const [size, px] of Object.entries(PHOTO_SIZES)) {
    const width = Math.round(photo.width * Math.min(1, px / longest))
    if (!byWidth.has(width)) byWidth.set(width, size as PhotoSize)
  }
  return [...byWidth].map(([width, size]) => `${mediaUrl(photo.id, size)} ${width}w`).join(', ')
}
