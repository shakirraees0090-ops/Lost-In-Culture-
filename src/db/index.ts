import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import * as schema from './schema.ts';

type PgDb = ReturnType<typeof drizzlePg<typeof schema>>;

declare global {
  var _postgresPool: Pool | undefined;
  var _pgliteClient: PGlite | undefined;
}

const connectionString =
  process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL || '';
const forcePgliteSnapshot = process.env.FORCE_PGLITE_SNAPSHOT === '1';
const useExternalPostgres =
  !forcePgliteSnapshot && Boolean(connectionString || process.env.SQL_HOST);

export const createPool = () => {
  if (!useExternalPostgres) {
    return null;
  }
  if (!global._postgresPool) {
    if (connectionString) {
      const isLocal =
        connectionString.includes('localhost') ||
        connectionString.includes('127.0.0.1');
      global._postgresPool = new Pool({
        connectionString,
        ssl: isLocal ? false : { rejectUnauthorized: false },
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    } else {
      global._postgresPool = new Pool({
        host: process.env.SQL_HOST,
        port: process.env.SQL_PORT ? Number(process.env.SQL_PORT) : 5432,
        user: process.env.SQL_USER,
        password: process.env.SQL_PASSWORD,
        database: process.env.SQL_DB_NAME,
        ssl:
          process.env.SQL_SSL === 'true'
            ? { rejectUnauthorized: false }
            : undefined,
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    }

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

function findSnapshotPath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'netlify/functions/pglite-seed.tar.gz'),
    path.resolve(process.cwd(), 'pglite-seed.tar.gz'),
  ];
  if (process.env.LAMBDA_TASK_ROOT) {
    candidates.unshift(
      path.resolve(
        process.env.LAMBDA_TASK_ROOT,
        'netlify/functions/pglite-seed.tar.gz'
      )
    );
  }
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

export const getPgliteClient = (): PGlite | null => {
  if (useExternalPostgres) return null;
  if (!global._pgliteClient) {
    const isServerless = Boolean(
      process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
    );
    if (isServerless) {
      const snapshotPath = forcePgliteSnapshot ? null : findSnapshotPath();
      if (snapshotPath) {
        const buf = fs.readFileSync(snapshotPath);
        global._pgliteClient = new PGlite({ loadDataDir: new Blob([buf]) });
      } else {
        global._pgliteClient = new PGlite();
      }
    } else {
      global._pgliteClient = new PGlite(
        path.resolve(process.cwd(), '.local-pgdata')
      );
    }
  }
  return global._pgliteClient;
};

export const pool = createPool();
export const pglite = getPgliteClient();

export const db: PgDb = pool
  ? drizzlePg(pool, { schema })
  : (drizzlePglite(pglite!, { schema }) as unknown as PgDb);
