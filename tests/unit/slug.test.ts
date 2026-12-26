import { expect, test } from 'vitest'
import { slugify } from '../../shared/utils/slug'

test('titles become readable addresses', () => {
  expect(slugify('Hồ Tây & Đêm mưa')).toBe('ho-tay-dem-mua')
  expect(slugify('Tà Xùa. 2021.01.04')).toBe('ta-xua-2021-01-04')
  expect(slugify('Straße in Köln!')).toBe('strasse-in-koln')
  expect(slugify('🌸')).toBe('album')
  expect(slugify(`${'a'.repeat(79)} b`)).toBe('a'.repeat(79))
})
