import type { RequestHandler } from '@sveltejs/kit';
import { Hono } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import { loadAppConfig, type Bindings } from '$lib/server/config/env';
import { register, login, refreshToken, logout } from '$lib/server/services/auth';
import { jwtAuth } from '$lib/server/middleware/jwt';

const app = new Hono<{ Bindings: Bindings }>().basePath('/api');

/**
 * Auth Endpoints
 */
app.post('/auth/register', async (c) => {
	try {
		const { email, password } = await c.req.json();
		const config = loadAppConfig(c.env);
		await register(c.env.d1Db, email, password);
		const { accessToken, refreshToken } = await login(c.env.d1Db, config, email, password);

		c.header(
			'Set-Cookie',
			`${config.cookies.refreshTokenName}=${refreshToken}; HttpOnly; Path=/; SameSite=${config.cookies.sameSite};${config.cookies.secure ? ' Secure;' : ''}`
		);
		return c.json({ accessToken });
	} catch (error) {
		console.error('Register error:', error);
		return c.json({ error: error instanceof Error ? error.message : 'Registration failed' }, 400);
	}
});

app.post('/auth/login', async (c) => {
	const { email, password } = await c.req.json();

	const config = loadAppConfig(c.env);
	const { accessToken, refreshToken } = await login(c.env.d1Db, config, email, password);

	c.header(
		'Set-Cookie',
		`${config.cookies.refreshTokenName}=${refreshToken}; HttpOnly; Path=/; SameSite=${config.cookies.sameSite};${config.cookies.secure ? ' Secure;' : ''}`
	);
	return c.json({ accessToken });
});

app.post('/auth/refresh', async (c) => {
	const config = loadAppConfig(c.env);

	const incoming = c.req
		.header('Cookie')
		?.match(new RegExp(`${config.cookies.refreshTokenName}=([^;]+)`))?.[1];
	if (!incoming) return c.json({ error: 'No refresh token' }, 401);

	const { accessToken, refreshToken: newRt } = await refreshToken(c.env.d1Db, config, incoming);
	c.header(
		'Set-Cookie',
		`${config.cookies.refreshTokenName}=${newRt}; HttpOnly; Path=/; SameSite=${config.cookies.sameSite};${config.cookies.secure ? ' Secure;' : ''}`
	);
	return c.json({ accessToken });
});

app.post('/auth/logout', async (c) => {
	const config = loadAppConfig(c.env);

	const incoming = c.req
		.header('Cookie')
		?.match(new RegExp(`${config.cookies.refreshTokenName}=([^;]+)`))?.[1];
	if (incoming) await logout(c.env.d1Db, incoming);
	// Clear cookie
	c.header(
		'Set-Cookie',
		`${config.cookies.refreshTokenName}=; HttpOnly; Path=/; SameSite=${config.cookies.sameSite}; Max-Age=0;${config.cookies.secure ? ' Secure;' : ''}`
	);
	return c.json({ success: true });
});

/**
 * Conversation Endpoints
 */
app.post('/conversation/start', jwtAuth, async (c) => {
	try {
		const user = c.get('user');
		if (!user || typeof user.sub !== 'string') return c.json({ error: 'Unauthorized' }, 401);

		const { createConversationalEngine } =
			await import('$lib/server/services/conversational-engine');
		const config = loadAppConfig(c.env);

		const conversationalEngine = createConversationalEngine(c.env.d1Db, config, c.env.AI);
		const context = await conversationalEngine.startConversation(user.sub);

		// Generate initial conversational message
		const { response } = await conversationalEngine.processUserResponse(
			context,
			'Hello, I want to create a personalized schedule.'
		);

		return c.json({
			conversationId: context.conversationId,
			message: response.message,
			progress: response.progress,
			isComplete: response.isComplete,
			extractedData: response.extractedData
		});
	} catch (error) {
		console.error('Start conversation error:', error);
		const errorMessage = error instanceof Error ? error.message : 'Failed to start conversation';

		// Provide specific error messages for common issues
		if (errorMessage === 'User not found') {
			return c.json(
				{
					error: 'Your account could not be found. Please try logging out and logging back in.'
				},
				401
			);
		}

		// Handle LLM provider errors
		if (errorMessage.includes('OpenAI API error') || errorMessage.includes('Gemini API error')) {
			return c.json(
				{
					error:
						"I'm having trouble connecting to my AI assistant right now. Please try again in a moment."
				},
				503
			);
		}

		return c.json({ error: errorMessage }, 500);
	}
});

app.post('/conversation/continue', jwtAuth, async (c) => {
	try {
		const user = c.get('user');
		if (!user || typeof user.sub !== 'string') return c.json({ error: 'Unauthorized' }, 401);

		const { conversationId, answer } = await c.req.json();

		if (!conversationId || !answer) {
			return c.json({ error: 'Missing required fields: conversationId, answer' }, 400);
		}

		const { createConversationalEngine } =
			await import('$lib/server/services/conversational-engine');
		const config = loadAppConfig(c.env);
		const conversationalEngine = createConversationalEngine(c.env.d1Db, config, c.env.AI);

		// Load existing conversation context
		let context = await conversationalEngine.loadConversation(conversationId);

		if (!context) {
			// If conversation not found, try to start a new one
			context = await conversationalEngine.startConversation(user.sub);
		}

		// Validate that the conversation belongs to the authenticated user
		if (context.userId !== user.sub) {
			return c.json({ error: 'Conversation not found' }, 404);
		}

		// Process the user response
		const { response } = await conversationalEngine.processUserResponse(context, answer);

		return c.json({
			message: response.message,
			progress: response.progress,
			isComplete: response.isComplete,
			extractedData: response.extractedData
		});
	} catch (error) {
		console.error('Continue conversation error:', error);
		const errorMessage = error instanceof Error ? error.message : 'Failed to continue conversation';

		// Provide specific error messages for common issues
		if (errorMessage === 'User not found') {
			return c.json(
				{
					error: 'Your account could not be found. Please try logging out and logging back in.'
				},
				401
			);
		}

		// Handle LLM provider errors
		if (errorMessage.includes('OpenAI API error') || errorMessage.includes('Gemini API error')) {
			return c.json(
				{
					error:
						"I'm having trouble connecting to my AI assistant right now. Please try again in a moment."
				},
				503
			);
		}

		return c.json({ error: errorMessage }, 500);
	}
});

// Admin/Debug endpoints (protected)
app.get('/admin/schedules', jwtAuth, async (c) => {
	const { SchedulesService } = await import('$lib/server/services/schedules');
	const service = new SchedulesService(c.env.d1Db);
	const user = c.get('user');
	if (!user || typeof user.sub !== 'string') return c.json({ error: 'Unauthorized' }, 401);
	const schedules = await service.getUserSchedules(user.sub);
	return c.json(schedules);
});

app.get('/admin/schedules/:id/qa', jwtAuth, async (c) => {
	const { SchedulesService } = await import('$lib/server/services/schedules');
	const service = new SchedulesService(c.env.d1Db);
	const user = c.get('user');
	if (!user || typeof user.sub !== 'string') return c.json({ error: 'Unauthorized' }, 401);
	const scheduleId = c.req.param('id');
	const schedule = await service.getSchedule(scheduleId);
	if (!schedule || schedule.userId !== user.sub) return c.json({ error: 'Not found' }, 404);
	const qa = await service.getScheduleQA(scheduleId);
	return c.json(qa);
});

// Handle Chrome DevTools requests
app.get('/.well-known/appspecific/com.chrome.devtools.json', (c) => {
	return c.json({ error: 'Not found' }, 404);
});

// Protected wildcard endpoint
app.get('/:wild', jwtAuth, (c) => {
	const wild = c.req.param('wild');
	return c.json({
		message: `Hello from Hono! You're now on /api/${wild}!`
	});
});

// Debug endpoint to check platform.env
export const GET: RequestHandler = ({ request, platform }) => {
	if (request.url.endsWith('/debug')) {
		return new Response(
			JSON.stringify({
				hasPlatform: !!platform,
				hasEnv: !!platform?.env,
				hasDB: !!platform?.env?.d1Db,
				envKeys: platform?.env ? Object.keys(platform.env) : [],
				url: request.url
			}),
			{
				headers: { 'Content-Type': 'application/json' }
			}
		);
	}

	if (request.url.endsWith('/test')) {
		return new Response('Test endpoint working', {
			headers: { 'Content-Type': 'text/plain' }
		});
	}

	const env = platform?.env as { d1Db: D1Database };
	// Set the D1 database instance for the db function
	if (env?.d1Db) {
		globalThis.d1Db = env.d1Db;
	}

	return app.fetch(request, env);
};
export const POST: RequestHandler = ({ request, platform }) => {
	const env = platform?.env as { d1Db: D1Database };
	if (env?.d1Db) {
		globalThis.d1Db = env.d1Db;
	}
	return app.fetch(request, env);
};
export const PUT: RequestHandler = ({ request, platform }) => {
	const env = platform?.env as { d1Db: D1Database };
	if (env?.d1Db) {
		globalThis.d1Db = env.d1Db;
	}
	return app.fetch(request, env);
};
export const DELETE: RequestHandler = ({ request, platform }) => {
	const env = platform?.env as { d1Db: D1Database };
	if (env?.d1Db) {
		globalThis.d1Db = env.d1Db;
	}
	return app.fetch(request, env);
};
export const PATCH: RequestHandler = ({ request, platform }) => {
	const env = platform?.env as { d1Db: D1Database };
	if (env?.d1Db) {
		globalThis.d1Db = env.d1Db;
	}
	return app.fetch(request, env);
};
