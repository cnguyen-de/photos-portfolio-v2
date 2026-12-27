import { expect, test } from 'vitest'
import { bySection } from '../../app/utils/bySection'

test('photos without a section come first and the others keep their order within it', () => {
  const photos = [
    { id: 'a', sectionId: 'winter' },
    { id: 'b', sectionId: null },
    { id: 'c', sectionId: 'spring' },
    { id: 'd', sectionId: 'winter' },
    { id: 'e', sectionId: 'gone' },
  ]
  const sorted = bySection(photos, [{ id: 'spring' }, { id: 'winter' }])
  expect(sorted.map((photo) => photo.id).join('')).toBe('becad')
})
