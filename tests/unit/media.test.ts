import { expect, test } from 'vitest'
import { mediaSrcset } from '../../shared/utils/media'

test('srcset announces the real width of portrait photos and skips duplicates', () => {
  expect(mediaSrcset({ id: 'x', width: 1600, height: 2400 })).toBe(
    '/media/x/sm 427w, /media/x/md 853w, /media/x/lg 1600w'
  )
  expect(mediaSrcset({ id: 'x', width: 600, height: 400 })).toBe('/media/x/sm 600w')
})
