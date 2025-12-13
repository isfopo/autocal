import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	// Cloudflare Workers specific configuration
	define: {
		// Ensure global is available for Cloudflare Workers
		global: 'globalThis'
	},
	optimizeDeps: {
		// Exclude Node.js specific modules that don't work in Cloudflare Workers
		exclude: ['better-sqlite3', 'drizzle-orm/better-sqlite3']
	}
});
