import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';

import * as schema from './schema';
import { loadAppConfig } from '../config/env';

const resolveFilePath = (databaseUrl: string): string => {
	if (databaseUrl.startsWith('file:')) {
		return databaseUrl.replace('file:', '');
	}

	return databaseUrl;
};

const createClient = () => {
	const {
		database: { url: databaseUrl }
	} = loadAppConfig();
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

// Lazy database initialization to avoid SSR issues
let _db: SqliteDb | undefined;

export const getDb = (): SqliteDb => {
	if (_db) return _db;
	_db = isProd ? createDb() : (globalThis._sqliteDb ??= createDb());
	return _db;
};

// Export db as a function for lazy initialization
export const db = getDb;
