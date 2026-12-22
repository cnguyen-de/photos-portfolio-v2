import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { onTestFinished } from 'vitest'
import { openDb } from '../../server/utils/db'
import { dataPaths, prepareDataDir } from '../../server/utils/storage'

export async function testStore() {
  const dir = await mkdtemp(join(tmpdir(), 'photos-test-'))
  const paths = dataPaths(dir)
  await prepareDataDir(paths)
  const db = openDb(paths.db)
  onTestFinished(async () => {
    db.$client.close()
    await rm(dir, { recursive: true })
  })
  return { db, paths }
}

export const testImage = (width = 60, height = 40) =>
  sharp({ create: { width, height, channels: 3, background: '#4488cc' } }).jpeg()
