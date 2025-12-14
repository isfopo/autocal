import type { Context, Next } from 'hono';
import { jwtVerify } from 'jose';
import type { JWTPayload } from 'jose';
import { TextEncoder } from 'util';
import { loadAppConfig } from '../config/env';

// Extend Hono context to include user property
declare module 'hono' {
	interface ContextVariableMap {
		user: JWTPayload;
	}
}

/**
 * Middleware to protect routes by verifying JWT access tokens.
 * Returns 401 if missing/invalid, attaches payload to context on success.
 */
export async function jwtAuth(c: Context, next: Next) {
	const authHeader = c.req.header('Authorization');
	if (!authHeader?.startsWith('Bearer ')) {
		return c.json({ error: 'Missing or invalid Authorization header' }, 401);
	}
	const token = authHeader.slice(7);
	const config = loadAppConfig(c.env);
	try {
		const { payload } = await jwtVerify(token, new TextEncoder().encode(config.jwt.accessSecret), {
			issuer: config.jwt.issuer
		});
		// Attach the JWT payload for downstream handlers
		c.set('user', payload as JWTPayload);
		return next();
	} catch (err) {
		console.error('JWT verification failed:', err);
		return c.json({ error: 'Unauthorized' }, 401);
	}
}
