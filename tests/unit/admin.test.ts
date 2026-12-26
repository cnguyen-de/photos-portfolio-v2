import { expect, test } from 'vitest'
import { isAdminEmail } from '../../server/utils/admin'

test('admin emails ignore case and spaces, and an empty list admits nobody', () => {
  expect(isAdminEmail('Anna@Example.com', 'ben@example.com, anna@example.com')).toBe(true)
  expect(isAdminEmail('eve@example.com', 'anna@example.com')).toBe(false)
  expect(isAdminEmail('', '')).toBe(false)
})
