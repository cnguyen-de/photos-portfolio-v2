import { expect, test } from 'vitest'
import { isAdminEmail } from '../../server/utils/admin'
import { createRateLimiter } from '../../server/utils/rateLimit'

test('limits each visitor separately and resets after the window', () => {
  const allow = createRateLimiter(2, 1000)
  expect([allow('a', 5000), allow('a', 5001), allow('a', 5002)]).toEqual([true, true, false])
  expect(allow('b', 5003)).toBe(true)
  expect(allow('a', 6000)).toBe(true)
})

test('admin emails ignore case and spaces, and an empty list admits nobody', () => {
  expect(isAdminEmail('Anna@Example.com', 'ben@example.com, anna@example.com')).toBe(true)
  expect(isAdminEmail('eve@example.com', 'anna@example.com')).toBe(false)
  expect(isAdminEmail('', '')).toBe(false)
})
