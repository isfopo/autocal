// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { D1Database } from '@cloudflare/workers-types';

declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		interface Platform {
			env: {
				d1Db: D1Database;
				[key: string]: unknown;
			};
		}
	}

	// Global variables for D1 database caching
	var _d1Db: D1Database | undefined;
	var d1Db: D1Database | undefined;
}

export {};
