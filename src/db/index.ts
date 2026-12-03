import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { PGlite } from '@electric-sql/pglite';
import path from 'path';
import { Pool } from 'pg';
import * as schema from './schema.ts';

type PgDb = ReturnType<typeof drizzlePg<typeof schema>>;

declare global {
  var _postgresPool: Pool | undefined;
  var _pgliteClient: PGlite | undefined;
}

const useExternalPostgres = Boolean(process.env.SQL_HOST);

export const createPool = () => {
  if (!useExternalPostgres) {
    return null;
  }
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

export const getPgliteClient = (): PGlite | null => {
  if (useExternalPostgres) return null;
  if (!global._pgliteClient) {
    const dataDir = path.resolve(process.cwd(), '.local-pgdata');
    global._pgliteClient = new PGlite(dataDir);
  }
  return global._pgliteClient;
};

const pool = createPool();
const pglite = getPgliteClient();

export const db: PgDb = pool
  ? drizzlePg(pool, { schema })
  : (drizzlePglite(pglite!, { schema }) as unknown as PgDb);
