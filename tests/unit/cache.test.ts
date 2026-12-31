import { expect, test, vi } from 'vitest'
import { remember, type Store } from '../../server/utils/cache.ts'

const nowhere: Store = { read: async () => undefined, write: () => {} }
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

test('an answer is loaded once and again when it is too old', async () => {
  const load = vi.fn(async () => load.mock.calls.length)
  expect(await remember('once', 50, nowhere, load)).toBe(1)
  expect(await remember('once', 50, nowhere, load)).toBe(1)
  await wait(60)
  expect(await remember('once', 50, nowhere, load)).toBe(2)
})

test('many requests at once load a new answer only once', async () => {
  await remember('flood', 1, nowhere, async () => 'old')
  await wait(5)
  const load = vi.fn(async () => {
    await wait(20)
    return 'new'
  })
  const all = await Promise.all(
    Array.from({ length: 50 }, () => remember('flood', 1, nowhere, load))
  )
  expect(load).toHaveBeenCalledTimes(1)
  expect(all.filter((answer) => answer === 'old')).toHaveLength(49)
})

test('the old answer stays while the database does not answer', async () => {
  const fail = () => Promise.reject(new Error('used up'))
  await expect(remember('outage', 1, nowhere, fail)).rejects.toThrow('used up')
  await remember('outage', 1, nowhere, async () => 'old')
  await wait(5)
  vi.spyOn(console, 'error').mockImplementationOnce(() => {})
  expect(await remember('outage', 1, nowhere, fail)).toBe('old')
})

test('an answer from the store is used, and "not there" is never kept', async () => {
  const write = vi.fn()
  const stored: Store = { read: async () => ({ at: Date.now(), data: 'stored' }), write }
  const load = vi.fn(async () => null)
  expect(await remember('stored', 1000, stored, load)).toBe('stored')
  expect(load).not.toHaveBeenCalled()

  expect(await remember('missing', 1000, { ...nowhere, write }, load)).toBeNull()
  expect(await remember('missing', 1000, { ...nowhere, write }, async () => 'here')).toBe('here')
  expect(write).toHaveBeenCalledTimes(1)
})
