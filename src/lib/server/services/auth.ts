import argon2 from 'argon2';
import { randomUUID } from 'crypto';
import { SignJWT } from 'jose';
import { TextEncoder } from 'util';
import { eq, and, isNull, gt } from 'drizzle-orm';
import bcrypt from 'bcrypt';
import { db } from '../db/sqlite';
import { users, sessions } from '../db/schema';
import { loadAppConfig } from '../config/env';

const now = () => new Date().toISOString();

/**
 * Registers a new user with the given email and password.
 * Returns the created user record { id, email }.
 */
export async function register(
	email: string,
	password: string
): Promise<{ id: string; email: string }> {
	const normalizedEmail = email.trim().toLowerCase();
	const existing = await db().select().from(users).where(eq(users.email, normalizedEmail));
	if (existing.length > 0) {
		throw new Error('User with that email already exists');
	}
	const passwordHash = await bcrypt.hash(password, 10);
	const [newUser] = await db()
		.insert(users)
		.values({ email: normalizedEmail, passwordHash })
		.returning({ id: users.id, email: users.email });
	return newUser;
}

/**
 * Authenticates a user and returns JWT access + refresh tokens.
 */
export async function login(
	email: string,
	password: string
): Promise<{ accessToken: string; refreshToken: string }> {
	const config = loadAppConfig();
	const normalizedEmail = email.trim().toLowerCase();
	const [user] = await db().select().from(users).where(eq(users.email, normalizedEmail));
	if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
		throw new Error('Invalid credentials');
	}
	const accessToken = await new SignJWT({ sub: user.id, email: user.email })
		.setProtectedHeader({ alg: 'HS256' })
		.setIssuedAt()
		.setExpirationTime(`${config.jwt.accessTokenTtlSeconds}s`)
		.setIssuer(config.jwt.issuer)
		.sign(new TextEncoder().encode(config.jwt.accessSecret));
	const refreshToken = randomUUID();
	const refreshHash = await bcrypt.hash(refreshToken, 10);
	const expiresAt = new Date(Date.now() + config.jwt.refreshTokenTtlSeconds * 1000).toISOString();
	await db()
		.insert(sessions)
		.values({ userId: user.id, refreshTokenHash: refreshHash, expiresAt, createdAt: now() });
	return { accessToken, refreshToken };
}

/**
 * Rotates the session using the provided refresh token, returning new tokens.
 */
export async function refreshToken(
	existingRefreshToken: string
): Promise<{ accessToken: string; refreshToken: string }> {
	const config = loadAppConfig();
	const sessionList = await db()
		.select()
		.from(sessions)
		.where(and(isNull(sessions.revokedAt), gt(sessions.expiresAt, now())));
	const session = await Promise.any(
		sessionList.map(async (s) => {
			if (await bcrypt.compare(existingRefreshToken, s.refreshTokenHash)) {
				return s;
			}
			throw new Error('no match');
		})
	).catch(() => null);
	if (!session) {
		throw new Error('invalid or expired session');
	}
	await db().update(sessions).set({ revokedAt: now() }).where(eq(sessions.id, session.id));
	const [user] = await db().select().from(users).where(eq(users.id, session.userId));
	if (!user) {
		throw new Error('User not found for session');
	}
	const accessToken = await new SignJWT({ sub: user.id, email: user.email })
		.setProtectedHeader({ alg: 'HS256' })
		.setIssuedAt()
		.setExpirationTime(`${config.jwt.accessTokenTtlSeconds}s`)
		.setIssuer(config.jwt.issuer)
		.sign(new TextEncoder().encode(config.jwt.accessSecret));
	const refreshToken = randomUUID();
	const refreshHash = await bcrypt.hash(refreshToken, 10);
	const expiresAt = new Date(Date.now() + config.jwt.refreshTokenTtlSeconds * 1000).toISOString();
	await db()
		.insert(sessions)
		.values({ userId: user.id, refreshTokenHash: refreshHash, expiresAt, createdAt: now() });
	return { accessToken, refreshToken };
}

/**
 * Logs out a user by invalidating the given refresh token.
 */
export async function logout(refreshToken: string): Promise<void> {
	const sessionList = await db()
		.select()
		.from(sessions)
		.where(and(isNull(sessions.revokedAt), gt(sessions.expiresAt, now())));
	await Promise.any(
		sessionList.map(async (s) => {
			if (await bcrypt.compare(refreshToken, s.refreshTokenHash)) {
				return db().update(sessions).set({ revokedAt: now() }).where(eq(sessions.id, s.id));
			}
			throw new Error('no match');
		})
	).catch(() => {});
}
