import { expect, test } from 'vitest'
import { sectionAnchors } from '../../app/utils/sectionAnchors'

test('every section gets a readable link of its own', () => {
  const titles = ['Mùa đông', 'Mùa Đông', 'Mùa đông 2', 'Content', '🌸']
  const anchors = sectionAnchors(titles.map((title, i) => ({ id: `${i}`, title })))
  expect([...anchors.values()]).toEqual([
    'mua-dong',
    'mua-dong-2',
    'mua-dong-2-2',
    'content-2',
    'album',
  ])
})
