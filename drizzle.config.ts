import { defineConfig } from 'drizzle-kit';

export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle',
	dialect: 'sqlite',
	dbCredentials: {
		url: 'file:./.wrangler/state/v3/d1/miniflare-D1DatabaseObject/5025442df5494513683559bef3f899d5fdd82abf86aa5483a35bc85aabc0c529.sqlite'
	}
});
