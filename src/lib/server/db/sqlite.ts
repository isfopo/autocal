import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';

import * as schema from './schema';

const resolveFilePath = (databaseUrl: string): string => {
	if (databaseUrl.startsWith('file:')) {
		return databaseUrl.replace('file:', '');
	}

	return databaseUrl;
};

const createClient = () => {
	const databaseUrl = process.env.DATABASE_URL ?? 'file:./var/sqlite/app.db';
	const filePath = resolveFilePath(databaseUrl);

	return new Database(filePath, {
		verbose: process.env.NODE_ENV === 'development' ? console.log : undefined
	});
};

const createDb = () => drizzle(createClient(), { schema });

type SqliteDb = ReturnType<typeof createDb>;

declare global {
	// eslint-disable-next-line no-var
	var _sqliteDb: SqliteDb | undefined;
}

const isProd = process.env.NODE_ENV === 'production';

export const db: SqliteDb = isProd ? createDb() : (globalThis._sqliteDb ??= createDb());
