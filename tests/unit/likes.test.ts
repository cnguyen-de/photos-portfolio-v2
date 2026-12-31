import { expect, test } from 'vitest'
import { addressKey } from '../../server/utils/likes.ts'

test('addresses of one IPv6 network count as one', () => {
  expect(addressKey('203.0.113.7')).toBe('203.0.113.7')
  expect(addressKey('2001:db8:1:2:3:4:5:6')).toBe('2001:db8:1:2')
  expect(addressKey('2001:db8:1:2::1')).toBe('2001:db8:1:2')
  expect(addressKey('2001:DB8::1')).toBe('2001:db8:0:0')
  expect(addressKey('2001:db8:1:3::1')).not.toBe(addressKey('2001:db8:1:2::1'))
  expect(addressKey('::1')).toBe('0:0:0:0')
})
