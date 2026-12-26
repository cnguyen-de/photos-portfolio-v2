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

/** The preview as a CSS background. Enlarged on its own it would look blocky, so an SVG blurs it. */
export const previewBackground = (preview: string) => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg'><filter id='b' x='0' y='0' width='1' height='1' color-interpolation-filters='sRGB'><feGaussianBlur stdDeviation='20' edgeMode='duplicate'/><feComponentTransfer><feFuncA type='linear' slope='0' intercept='1'/></feComponentTransfer></filter><image filter='url(#b)' width='100%' height='100%' preserveAspectRatio='xMidYMid slice' href='data:image/webp;base64,${preview}'/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0 / 100% 100%`
}

export const mediaSrcset = (photo: { id: string; width: number; height: number }) => {
  const longest = Math.max(photo.width, photo.height)
  const byWidth = new Map<number, PhotoSize>()
  for (const [size, px] of Object.entries(PHOTO_SIZES)) {
    const width = Math.round(photo.width * Math.min(1, px / longest))
    if (!byWidth.has(width)) byWidth.set(width, size as PhotoSize)
  }
  return [...byWidth].map(([width, size]) => `${mediaUrl(photo.id, size)} ${width}w`).join(', ')
}
