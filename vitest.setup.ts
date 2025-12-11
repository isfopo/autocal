import path from 'path';
import { resetEnv, seedEnv } from './src/lib/server/config/env.test';

// Seed environment variables before loading modules that depend on them.
resetEnv();
seedEnv('local');

const { migrate } = await import('drizzle-orm/better-sqlite3/migrator');
const { getDb } = await import('./src/lib/server/db/sqlite');

const db = getDb();
await migrate(db, { migrationsFolder: path.resolve(process.cwd(), 'drizzle') });

// Clean tables before test suite to ensure idempotent runs
const { users, sessions } = await import('./src/lib/server/db/schema');
await db.delete(sessions).execute();
await db.delete(users).execute();
