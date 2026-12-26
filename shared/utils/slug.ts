const MAX_LENGTH = 80

/** "Hồ Tây & Đêm mưa" becomes "ho-tay-dem-mua". */
export const slugify = (title: string) =>
  title
    .replace(/[đĐ]/g, 'd')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_LENGTH)
    .replace(/^-|-$/g, '') || 'album'
