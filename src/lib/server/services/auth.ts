import { randomUUID } from 'crypto';
import { SignJWT } from 'jose';
import { eq, and, isNull, gt } from 'drizzle-orm';
import { createD1Db } from '../db';
import { users, sessions } from '../db/schema';
import { loadAppConfig } from '../config/env';
import type { D1Database } from '@cloudflare/workers-types';

// Web Crypto API implementation for password hashing in Cloudflare Workers
const hashPassword = async (password: string): Promise<string> => {
	const encoder = new TextEncoder();
	const data = encoder.encode(password);
	const hashBuffer = await crypto.subtle.digest('SHA-256', data);
	const hashArray = Array.from(new Uint8Array(hashBuffer));
	const hashHex = hashArray.map((byte) => byte.toString(16).padStart(2, '0')).join('');
	return hashHex;
};

const comparePassword = async (password: string, hash: string): Promise<boolean> => {
	const passwordHash = await hashPassword(password);
	return passwordHash === hash;
};

const now = () => new Date().toISOString();

/**
 * Registers a new user with the given email and password.
 * Returns the created user record { id, email }.
 */
export async function register(
	d1Db: D1Database,
	email: string,
	password: string
): Promise<{ id: string; email: string }> {
	const db = createD1Db(d1Db);
	const normalizedEmail = email.trim().toLowerCase();
	const existing = await db.select().from(users).where(eq(users.email, normalizedEmail));
	if (existing.length > 0) {
		throw new Error('User with that email already exists');
	}
	const passwordHash = await hashPassword(password);
	const [newUser] = await db
		.insert(users)
		.values({ email: normalizedEmail, passwordHash })
		.returning({ id: users.id, email: users.email });
	return newUser;
}

/**
 * Authenticates a user and returns JWT access + refresh tokens.
 */
export async function login(
	d1Db: D1Database,
	email: string,
	password: string
): Promise<{ accessToken: string; refreshToken: string }> {
	const db = createD1Db(d1Db);
	const config = loadAppConfig();
	const normalizedEmail = email.trim().toLowerCase();
	const [user] = await db.select().from(users).where(eq(users.email, normalizedEmail));
	if (!user || !(await comparePassword(password, user.passwordHash))) {
		throw new Error('Invalid credentials');
	}
	const accessToken = await new SignJWT({ sub: user.id, email: user.email })
		.setProtectedHeader({ alg: 'HS256' })
		.setIssuedAt()
		.setExpirationTime(`${config.jwt.accessTokenTtlSeconds}s`)
		.setIssuer(config.jwt.issuer)
		.sign(new TextEncoder().encode(config.jwt.accessSecret));
	const refreshToken = randomUUID();
	const refreshHash = await hashPassword(refreshToken);
	const expiresAt = new Date(Date.now() + config.jwt.refreshTokenTtlSeconds * 1000).toISOString();
	await db.insert(sessions).values({
		userId: user.id,
		refreshTokenHash: refreshHash,
		expiresAt,
		createdAt: now()
	});
	return { accessToken, refreshToken };
}

/**
 * Rotates the session using the provided refresh token, returning new tokens.
 */
export async function refreshToken(
	d1Db: D1Database,
	existingRefreshToken: string
): Promise<{ accessToken: string; refreshToken: string }> {
	const db = createD1Db(d1Db);
	const config = loadAppConfig();
	const sessionList = await db
		.select()
		.from(sessions)
		.where(and(isNull(sessions.revokedAt), gt(sessions.expiresAt, now())));
	const session = await Promise.any(
		sessionList.map(async (s: typeof sessions.$inferSelect) => {
			if (await comparePassword(existingRefreshToken, s.refreshTokenHash)) {
				return s;
			}
			throw new Error('no match');
		})
	).catch(() => null);
	if (!session) {
		throw new Error('invalid or expired session');
	}
	await db.update(sessions).set({ revokedAt: now() }).where(eq(sessions.id, session.id));
	const [user] = await db.select().from(users).where(eq(users.id, session.userId));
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
	const refreshHash = await hashPassword(refreshToken);
	const expiresAt = new Date(Date.now() + config.jwt.refreshTokenTtlSeconds * 1000).toISOString();
	await db.insert(sessions).values({
		userId: user.id,
		refreshTokenHash: refreshHash,
		expiresAt,
		createdAt: now()
	});
	return { accessToken, refreshToken };
}

/**
 * Logs out a user by invalidating the given refresh token.
 */
export async function logout(d1Db: D1Database, refreshToken: string): Promise<void> {
	const db = createD1Db(d1Db);
	const sessionList = await db
		.select()
		.from(sessions)
		.where(and(isNull(sessions.revokedAt), gt(sessions.expiresAt, now())));
	await Promise.any(
		sessionList.map(async (s: typeof sessions.$inferSelect) => {
			if (await comparePassword(refreshToken, s.refreshTokenHash)) {
				return db.update(sessions).set({ revokedAt: now() }).where(eq(sessions.id, s.id));
			}
			throw new Error('no match');
		})
	).catch(() => {});
}
