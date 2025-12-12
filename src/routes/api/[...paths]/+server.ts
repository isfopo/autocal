import type { RequestHandler } from '@sveltejs/kit';
import { Hono } from 'hono';
import { loadAppConfig } from '$lib/server/config/env';
import { register, login, refreshToken, logout } from '$lib/server/services/auth';
import { jwtAuth } from '$lib/server/middleware/jwt';

const app = new Hono().basePath('/api');

/**
 * Auth Endpoints
 */
app.post('/auth/register', async (c) => {
	try {
		const { email, password } = await c.req.json();
		await register(email, password);
		const { accessToken, refreshToken } = await login(email, password);
		const config = loadAppConfig();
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
	const { accessToken, refreshToken } = await login(email, password);
	const config = loadAppConfig();
	c.header(
		'Set-Cookie',
		`${config.cookies.refreshTokenName}=${refreshToken}; HttpOnly; Path=/; SameSite=${config.cookies.sameSite};${config.cookies.secure ? ' Secure;' : ''}`
	);
	return c.json({ accessToken });
});

app.post('/auth/refresh', async (c) => {
	const config = loadAppConfig();
	const incoming = c.req
		.header('Cookie')
		?.match(new RegExp(`${config.cookies.refreshTokenName}=([^;]+)`))?.[1];
	if (!incoming) return c.json({ error: 'No refresh token' }, 401);
	const { accessToken, refreshToken: newRt } = await refreshToken(incoming);
	c.header(
		'Set-Cookie',
		`${config.cookies.refreshTokenName}=${newRt}; HttpOnly; Path=/; SameSite=${config.cookies.sameSite};${config.cookies.secure ? ' Secure;' : ''}`
	);
	return c.json({ accessToken });
});

app.post('/auth/logout', async (c) => {
	const config = loadAppConfig();
	const incoming = c.req
		.header('Cookie')
		?.match(new RegExp(`${config.cookies.refreshTokenName}=([^;]+)`))?.[1];
	if (incoming) await logout(incoming);
	// Clear cookie
	c.header(
		'Set-Cookie',
		`${config.cookies.refreshTokenName}=; HttpOnly; Path=/; SameSite=${config.cookies.sameSite}; Max-Age=0;${config.cookies.secure ? ' Secure;' : ''}`
	);
	return c.json({ success: true });
});

app.get('/hello', (c) => {
	return c.json({
		message: 'Hello from Hono!'
	});
});

/**
 * Conversation Endpoints
 */
app.post('/conversation/start', jwtAuth, async (c) => {
	try {
		const user = c.get('user');
		if (!user || typeof user.sub !== 'string') return c.json({ error: 'Unauthorized' }, 401);

		const { conversationService } = await import('$lib/server/services/conversation');
		const conversationState = await conversationService.startConversation(user.sub);

		// Get the first question
		const response = conversationService.getNextQuestion(conversationState);

		return c.json({
			conversationId: conversationState.id,
			question: response.question?.text || null,
			progress: response.progress,
			isComplete: response.isComplete
		});
	} catch (error) {
		console.error('Start conversation error:', error);
		return c.json(
			{ error: error instanceof Error ? error.message : 'Failed to start conversation' },
			500
		);
	}
});

app.post('/conversation/continue', jwtAuth, async (c) => {
	try {
		const user = c.get('user');
		if (!user || typeof user.sub !== 'string') return c.json({ error: 'Unauthorized' }, 401);

		const { conversationId, answer, questionId } = await c.req.json();

		if (!conversationId || !answer || !questionId) {
			return c.json({ error: 'Missing required fields: conversationId, answer, questionId' }, 400);
		}

		const { conversationService } = await import('$lib/server/services/conversation');

		// For now, create a mock conversation state since we don't have persistence yet
		// TODO: Load from database
		const mockState = await conversationService.startConversation(user.sub);
		mockState.id = conversationId;

		// Submit the answer
		const updatedState = await conversationService.submitAnswer(mockState, questionId, answer);

		// Get the next question
		const response = conversationService.getNextQuestion(updatedState);

		return c.json({
			question: response.question?.text || null,
			progress: response.progress,
			isComplete: response.isComplete
		});
	} catch (error) {
		console.error('Continue conversation error:', error);
		return c.json(
			{ error: error instanceof Error ? error.message : 'Failed to continue conversation' },
			500
		);
	}
});

// Admin/Debug endpoints (protected)
app.get('/admin/schedules', jwtAuth, async (c) => {
	const { SchedulesService } = await import('$lib/server/services/schedules');
	const service = new SchedulesService();
	const user = c.get('user');
	if (!user || typeof user.sub !== 'string') return c.json({ error: 'Unauthorized' }, 401);
	const schedules = await service.getUserSchedules(user.sub);
	return c.json(schedules);
});

app.get('/admin/schedules/:id/qa', jwtAuth, async (c) => {
	const { SchedulesService } = await import('$lib/server/services/schedules');
	const service = new SchedulesService();
	const user = c.get('user');
	if (!user || typeof user.sub !== 'string') return c.json({ error: 'Unauthorized' }, 401);
	const scheduleId = c.req.param('id');
	const schedule = await service.getSchedule(scheduleId);
	if (!schedule || schedule.userId !== user.sub) return c.json({ error: 'Not found' }, 404);
	const qa = await service.getScheduleQA(scheduleId);
	return c.json(qa);
});

// Protected wildcard endpoint
app.get('/:wild', jwtAuth, (c) => {
	const wild = c.req.param('wild');
	return c.json({
		message: `Hello from Hono! You're now on /api/${wild}!`
	});
});

// Universal handler that delegates all HTTP methods to Hono
export const GET: RequestHandler = ({ request }) => app.fetch(request);
export const POST: RequestHandler = ({ request }) => app.fetch(request);
export const PUT: RequestHandler = ({ request }) => app.fetch(request);
export const DELETE: RequestHandler = ({ request }) => app.fetch(request);
export const PATCH: RequestHandler = ({ request }) => app.fetch(request);
