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

export const schedulesRelations = relations(schedules, ({ one }) => ({
	user: one(users, {
		fields: [schedules.userId],
		references: [users.id]
	})
}));
