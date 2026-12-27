import { expect, test } from 'vitest'
import { moveItem, moveItems } from '../../app/utils/moveItem'

const ids = ['a', 'b', 'c', 'd', 'e']

test('one item moves to a place', () => {
  expect(moveItem(ids, 'a', 2)).toEqual(['b', 'c', 'a', 'd', 'e'])
  expect(moveItem(ids, 'e', 0)).toEqual(['e', 'a', 'b', 'c', 'd'])
})

test('several items move together and keep their order', () => {
  expect(moveItems(ids, ['e', 'b'], 'd')).toEqual(['a', 'c', 'b', 'e', 'd'])
  expect(moveItems(ids, ['a', 'c'], 'd', true)).toEqual(['b', 'd', 'a', 'c', 'e'])
  expect(moveItems(ids, ['a', 'c'], 'c')).toEqual(ids)
})
