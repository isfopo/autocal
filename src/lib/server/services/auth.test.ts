import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { seedEnv, resetEnv } from '../config/env.test';

import { register, login, refreshToken, logout } from './auth';

beforeEach(() => {
	resetEnv();
	seedEnv('local');
});

afterAll(() => resetEnv());

// NOTE: These tests assume a running SQLite DB with migrations applied (using local environment).
// Future: Hook into test setup to initialize DB schema before each test.

describe('Auth Service', () => {
	it('should register a new user with email and password', async () => {
		const user = await register('test@example.com', 'StrongP@ssw0rd');
		expect(user).toHaveProperty('id');
		expect(user.email).toBe('test@example.com');
	});

	it('should not allow registering the same email twice', async () => {
		await register('dup@example.com', 'Password1');
		await expect(register('dup@example.com', 'Password1')).rejects.toThrow(/already exists/);
	});

	it('should login with correct credentials and return tokens', async () => {
		await register('login@example.com', 'Pass123!');
		const { accessToken, refreshToken } = await login('login@example.com', 'Pass123!');
		expect(accessToken).toMatch(/^ey/); // JWT starts with ey...
		expect(refreshToken.length).toBeGreaterThan(0);
	});

	it('should reject login with invalid password', async () => {
		await register('badpass@example.com', 'GoodPass1');
		await expect(login('badpass@example.com', 'WrongPass')).rejects.toThrow(/Invalid credentials/);
	});

	it('should refresh tokens given a valid refresh token', async () => {
		await register('refresh@example.com', 'PassRefresh1');
		const { refreshToken: rt } = await login('refresh@example.com', 'PassRefresh1');
		const tokens = await refreshToken(rt);
		expect(tokens.accessToken).not.toBeUndefined();
		expect(tokens.refreshToken).not.toBeUndefined();
	});

	it('should logout and invalidate the session', async () => {
		await register('logout@example.com', 'LogoutPass1');
		const { refreshToken: rt } = await login('logout@example.com', 'LogoutPass1');
		await expect(logout(rt)).resolves.not.toThrow();
		await expect(refreshToken(rt)).rejects.toThrow(/invalid or expired session/);
	});
});
