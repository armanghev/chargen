import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import type { NeonHttpDatabase } from 'drizzle-orm/neon-http'
import * as schema from './schema'

type DB = NeonHttpDatabase<typeof schema>

let _db: DB | undefined

function getDb(): DB {
  if (!_db) {
    const url = process.env.DATABASE_URL
    if (!url) {
      throw new Error('DATABASE_URL is not set')
    }
    _db = drizzle(neon(url), { schema })
  }
  return _db
}

export const db = new Proxy({} as DB, {
  get(_target, prop) {
    const real = getDb()
    const value = Reflect.get(real as object, prop, real)
    if (typeof value === 'function') {
      return value.bind(real)
    }
    return value
  },
})

export * from './schema'
