import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest';
import { seedEnv, resetEnv } from '../config/env.test';
import { loadAppConfig } from '../config/env';

import { register, login, refreshToken, logout } from './auth';

// Mock D1Database
const mockD1Db = {
	prepare: vi.fn(() => ({
		run: vi.fn(),
		all: vi.fn(),
		first: vi.fn()
	}))
} as any;

beforeEach(() => {
	resetEnv();
	seedEnv('local');
});

afterAll(() => resetEnv());

// NOTE: These tests assume a running SQLite DB with migrations applied (using local environment).
// Future: Hook into test setup to initialize DB schema before each test.

describe('Auth Service', () => {
	const mockEnv = {
		d1Db: mockD1Db,
		ASSETS: {},
		APP_ENV: process.env.APP_ENV,
		LLM_PROVIDER: process.env.LLM_PROVIDER,
		LLM_TEMPERATURE: process.env.LLM_TEMPERATURE,
		LLM_MAX_TOKENS: process.env.LLM_MAX_TOKENS,
		JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET_LOCAL,
		JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET_LOCAL,
		JWT_ACCESS_TTL_SECONDS: process.env.JWT_ACCESS_TTL_SECONDS,
		JWT_REFRESH_TTL_SECONDS: process.env.JWT_REFRESH_TTL_SECONDS,
		JWT_ISSUER: process.env.JWT_ISSUER,
		GEMINI_API_KEY: process.env.GEMINI_API_KEY
	};
	const config = loadAppConfig(mockEnv as any);

	it('should register a new user with email and password', async () => {
		const user = await register(mockD1Db, 'test@example.com', 'StrongP@ssw0rd');
		expect(user).toHaveProperty('id');
		expect(user.email).toBe('test@example.com');
	});

	it('should not allow registering the same email twice', async () => {
		await register(mockD1Db, 'dup@example.com', 'Password1');
		await expect(register(mockD1Db, 'dup@example.com', 'Password1')).rejects.toThrow(
			/already exists/
		);
	});

	it('should login with correct credentials and return tokens', async () => {
		await register(mockD1Db, 'login@example.com', 'Pass123!');
		const { accessToken, refreshToken } = await login(
			mockD1Db,
			config,
			'login@example.com',
			'Pass123!'
		);
		expect(accessToken).toMatch(/^ey/); // JWT starts with ey...
		expect(refreshToken.length).toBeGreaterThan(0);
	});

	it('should reject login with invalid password', async () => {
		await register(mockD1Db, 'badpass@example.com', 'GoodPass1');
		await expect(login(mockD1Db, config, 'badpass@example.com', 'WrongPass')).rejects.toThrow(
			/Invalid credentials/
		);
	});

	it('should refresh tokens given a valid refresh token', async () => {
		await register(mockD1Db, 'refresh@example.com', 'PassRefresh1');
		const { refreshToken: rt } = await login(
			mockD1Db,
			config,
			'refresh@example.com',
			'PassRefresh1'
		);
		const tokens = await refreshToken(mockD1Db, config, rt);
		expect(tokens.accessToken).not.toBeUndefined();
		expect(tokens.refreshToken).not.toBeUndefined();
	});

	it('should logout and invalidate the session', async () => {
		await register(mockD1Db, 'logout@example.com', 'LogoutPass1');
		const { refreshToken: rt } = await login(mockD1Db, config, 'logout@example.com', 'LogoutPass1');
		await expect(logout(mockD1Db, rt)).resolves.not.toThrow();
		await expect(refreshToken(mockD1Db, config, rt)).rejects.toThrow(/invalid or expired session/);
	});
});
