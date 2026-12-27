const MAX_LENGTH = 80

/** "Đêm mưa" becomes "dem mua". */
export const withoutMarks = (text: string) =>
  text.replace(/đ/g, 'd').replace(/Đ/g, 'D').normalize('NFD').replace(/\p{M}/gu, '')

/** "Hồ Tây & Đêm mưa" becomes "ho-tay-dem-mua". */
export const slugify = (title: string) =>
  withoutMarks(title)
    .replace(/ß/g, 'ss')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_LENGTH)
    .replace(/^-|-$/g, '') || 'album'
