import { drizzle } from 'drizzle-orm/d1';
import type { D1Database } from '@cloudflare/workers-types';

import * as schema from './schema';

export interface Env {
	d1Db: D1Database;
}

const createDb = (d1Db: D1Database) => drizzle(d1Db, { schema });

export type D1Db = ReturnType<typeof createDb>;

// Create database instance for a specific D1 database
export const createD1Db = (d1Db: D1Database): D1Db => {
	return createDb(d1Db);
};
