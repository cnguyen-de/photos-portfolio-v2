import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from '../db/schema'

export type Db = ReturnType<typeof openDb>

export function openDb(file: string, migrationsFolder = 'drizzle') {
  const client = new Database(file)
  client.pragma('journal_mode = WAL')
  client.pragma('foreign_keys = ON')
  client.pragma('busy_timeout = 5000')
  const db = drizzle({ client, schema })
  migrate(db, { migrationsFolder })
  const createdAt = Date.now()
  db.insert(schema.collections)
    .values([
      { id: 'homepage', kind: 'homepage', title: 'Homepage', createdAt },
      { id: 'gallery', kind: 'gallery', title: 'Gallery', createdAt },
    ])
    .onConflictDoNothing()
    .run()
  return db
}

let instance: Db | undefined

export function initDb(file: string) {
  instance ??= openDb(file)
  return instance
}

export function useDb() {
  if (!instance) throw new Error('Database used before startup finished')
  return instance
}
