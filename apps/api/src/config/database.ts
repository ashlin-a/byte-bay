import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

// Lazy Proxy: integration tests set DATABASE_URL inside getTestContext() at
// top-level await, but ES static imports (e.g. a service imported by a test
// file) can load this module first. Reading process.env.DATABASE_URL at module
// load would cache postgres-js's default localhost:5432 client and poison
// every later query. Defer to first property access.
type Db = ReturnType<typeof drizzle>;

let instance: Db | null = null;

function getDb(): Db {
  if (!instance) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error(
        'DATABASE_URL is not set. Refusing to fall back to postgres-js default (localhost:5432).',
      );
    }
    instance = drizzle({ client: postgres(url) });
  }
  return instance;
}

export const db = new Proxy({} as Db, {
  get(_target, prop) {
    const target = getDb();
    const value = Reflect.get(target, prop);
    return typeof value === 'function' ? value.bind(target) : value;
  },
  has(_target, prop) {
    return Reflect.has(getDb(), prop);
  },
  ownKeys() {
    return Reflect.ownKeys(getDb());
  },
  getOwnPropertyDescriptor(_target, prop) {
    return Reflect.getOwnPropertyDescriptor(getDb(), prop);
  },
});
