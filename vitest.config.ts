import { defineConfig } from 'vitest/config';

// Configure Vitest to run server-focused tests in a Node.js-like environment.
export default defineConfig({
	test: {
		environment: 'node',
		globals: true,
		include: ['src/**/*.test.ts'],
		setupFiles: 'vitest.setup.ts'
	}
});
