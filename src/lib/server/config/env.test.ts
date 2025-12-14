import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { AppEnvironment } from './env';
import { loadAppConfig } from './env';

const ORIGINAL_ENV = { ...process.env };
const ENV_KEYS_TO_CLEAR = [
	'APP_ENV',
	'JWT_ACCESS_SECRET_LOCAL',
	'JWT_REFRESH_SECRET_LOCAL',
	'JWT_ACCESS_SECRET_STAGING',
	'JWT_REFRESH_SECRET_STAGING',
	'JWT_ACCESS_SECRET_PRODUCTION',
	'JWT_REFRESH_SECRET_PRODUCTION',
	'REFRESH_TOKEN_COOKIE_NAME',
	'JWT_ACCESS_TTL_SECONDS',
	'JWT_REFRESH_TTL_SECONDS'
];

const setEnv = (values: Partial<NodeJS.ProcessEnv>) => {
	process.env = {
		...process.env,
		...values
	};
};

export const resetEnv = () => {
	process.env = { ...ORIGINAL_ENV };
	for (const key of ENV_KEYS_TO_CLEAR) {
		delete process.env[key];
	}
};

export const seedEnv = (environment: AppEnvironment) => {
	const baseEnv: Partial<NodeJS.ProcessEnv> = {
		APP_ENV: environment,
		[`JWT_ACCESS_SECRET_${environment.toUpperCase()}`]: `${environment}-access-secret`,
		[`JWT_REFRESH_SECRET_${environment.toUpperCase()}`]: `${environment}-refresh-secret`,
		REFRESH_TOKEN_COOKIE_NAME: 'autocal_refresh'
	};

	// Add LLM configuration for non-local environments
	if (environment !== 'local') {
		baseEnv[`OPENAI_API_KEY_${environment.toUpperCase()}`] = `${environment}-openai-key`;
		baseEnv[`GEMINI_API_KEY_${environment.toUpperCase()}`] = `${environment}-gemini-key`;
		// Only set default LLM_PROVIDER if not already set in environment
		if (!process.env.LLM_PROVIDER) {
			baseEnv.LLM_PROVIDER = 'openai';
		}
	}

	setEnv(baseEnv);
};

beforeEach(() => {
	resetEnv();
});

afterEach(() => {
	resetEnv();
});

describe('loadAppConfig', () => {
	it('returns a complete config for the local environment', () => {
		seedEnv('local');

		const config = loadAppConfig(c.env);

		expect(config.environment).toBe('local');
		expect(config.jwt.accessSecret).toBe('local-access-secret');
		expect(config.jwt.refreshSecret).toBe('local-refresh-secret');
		expect(config.jwt.accessTokenTtlSeconds).toBeGreaterThan(0);
		expect(config.jwt.refreshTokenTtlSeconds).toBeGreaterThan(0);
		expect(config.cookies.refreshTokenName).toBe('autocal_refresh');
		expect(config.cookies.secure).toBe(false);
	});

	it('uses staging values and enforces secure refresh cookie', () => {
		seedEnv('staging');

		const config = loadAppConfig();

		expect(config.environment).toBe('staging');
		expect(config.cookies.secure).toBe(true);
		expect(config.jwt.accessSecret).toBe('staging-access-secret');
		expect(config.jwt.refreshSecret).toBe('staging-refresh-secret');
	});

	it('defaults to the local environment when APP_ENV is not set', () => {
		seedEnv('local');
		setEnv({ APP_ENV: undefined });

		const config = loadAppConfig();

		expect(config.environment).toBe('local');
	});

	it('throws a descriptive error when a required secret is missing', () => {
		setEnv({
			APP_ENV: 'production',
			JWT_ACCESS_SECRET_PRODUCTION: 'production-access-secret'
		});

		expect(() => loadAppConfig()).toThrowError(
			/JWT_REFRESH_SECRET_PRODUCTION must be defined for the production environment/
		);
	});
});
