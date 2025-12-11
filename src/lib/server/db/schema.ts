import { randomUUID } from 'node:crypto';
import { relations } from 'drizzle-orm';
import { sqliteTable, text } from 'drizzle-orm/sqlite-core';

const now = () => new Date().toISOString();

export const users = sqliteTable('users', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => randomUUID()),
	email: text('email').notNull().unique(),
	passwordHash: text('password_hash').notNull(),
	name: text('name'),
	createdAt: text('created_at').notNull().$defaultFn(now),
	updatedAt: text('updated_at').notNull().$defaultFn(now)
});

export const schedules = sqliteTable('schedules', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => randomUUID()),
	userId: text('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	title: text('title'),
	status: text('status').notNull().default('collecting'),
	preferences: text('preferences_json').$type<Record<string, unknown> | null>(),
	icsSlug: text('ics_slug').unique(),
	createdAt: text('created_at').notNull().$defaultFn(now),
	updatedAt: text('updated_at').notNull().$defaultFn(now)
});

export const usersRelations = relations(users, ({ many }) => ({
	schedules: many(schedules)
}));

export const schedulesRelations = relations(schedules, ({ one, many }) => ({
	user: one(users, {
		fields: [schedules.userId],
		references: [users.id]
	}),
	sessions: many(scheduleSessions),
	events: many(events)
}));

// sessions: stores refresh-token sessions for rotating JWT refresh tokens
export const sessions = sqliteTable('sessions', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => randomUUID()),
	userId: text('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	refreshTokenHash: text('refresh_token_hash').notNull(),
	createdAt: text('created_at').notNull().$defaultFn(now),
	expiresAt: text('expires_at').notNull(),
	revokedAt: text('revoked_at').$type<string | null>()
});

export const sessionsRelations = relations(sessions, ({ one }) => ({
	user: one(users, {
		fields: [sessions.userId],
		references: [users.id]
	})
}));

// schedule_sessions: tracks conversation runs for each schedule
export const scheduleSessions = sqliteTable('schedule_sessions', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => randomUUID()),
	scheduleId: text('schedule_id')
		.notNull()
		.references(() => schedules.id, { onDelete: 'cascade' }),
	currentStage: text('current_stage').notNull().default('collecting'),
	messagePointer: text('message_pointer'), // optional pointer to last message
	createdAt: text('created_at').notNull().$defaultFn(now),
	updatedAt: text('updated_at').notNull().$defaultFn(now)
});

// questions_answers: stores Q&A pairs with metadata
export const questionsAnswers = sqliteTable('questions_answers', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => randomUUID()),
	scheduleSessionId: text('schedule_session_id')
		.notNull()
		.references(() => scheduleSessions.id, { onDelete: 'cascade' }),
	question: text('question').notNull(),
	answer: text('answer').notNull(),
	topicTags: text('topic_tags').$type<string[] | null>(), // JSON array of tags
	confidence: text('confidence').$type<number | null>(), // optional confidence score
	createdAt: text('created_at').notNull().$defaultFn(now)
});

// events: optional structured schedule events for analytics
export const events = sqliteTable('events', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => randomUUID()),
	scheduleId: text('schedule_id')
		.notNull()
		.references(() => schedules.id, { onDelete: 'cascade' }),
	title: text('title').notNull(),
	startTime: text('start_time').notNull(),
	endTime: text('end_time').notNull(),
	description: text('description'),
	createdAt: text('created_at').notNull().$defaultFn(now)
});

// Relations are already defined above

export const scheduleSessionsRelations = relations(scheduleSessions, ({ one, many }) => ({
	schedule: one(schedules, {
		fields: [scheduleSessions.scheduleId],
		references: [schedules.id]
	}),
	questionsAnswers: many(questionsAnswers)
}));

export const questionsAnswersRelations = relations(questionsAnswers, ({ one }) => ({
	scheduleSession: one(scheduleSessions, {
		fields: [questionsAnswers.scheduleSessionId],
		references: [scheduleSessions.id]
	})
}));

export const eventsRelations = relations(events, ({ one }) => ({
	schedule: one(schedules, {
		fields: [events.scheduleId],
		references: [schedules.id]
	})
}));
