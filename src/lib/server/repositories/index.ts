import { eq, desc } from 'drizzle-orm';
import { createD1Db } from '../db/d1';
import { schedules, scheduleSessions, questionsAnswers, events } from '../db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import type { D1Database } from '@cloudflare/workers-types';

type Schedule = InferSelectModel<typeof schedules>;
type ScheduleSession = InferSelectModel<typeof scheduleSessions>;
type QuestionAnswer = InferSelectModel<typeof questionsAnswers>;
type Event = InferSelectModel<typeof events>;

// Schedules Repository
export class SchedulesRepository {
	constructor(private d1Db: D1Database) {}

	private get db() {
		return createD1Db(this.d1Db);
	}

	async create(data: {
		userId: string;
		title?: string;
		preferences?: Record<string, unknown>;
	}): Promise<Schedule> {
		const [schedule] = await this.db
			.insert(schedules)
			.values({
				userId: data.userId,
				title: data.title,
				preferences: data.preferences || null
			})
			.returning();
		return schedule;
	}

	async findById(id: string): Promise<Schedule | null> {
		const [schedule] = await this.db.select().from(schedules).where(eq(schedules.id, id)).limit(1);
		return schedule || null;
	}

	async findByUserId(userId: string): Promise<Schedule[]> {
		return await this.db
			.select()
			.from(schedules)
			.where(eq(schedules.userId, userId))
			.orderBy(desc(schedules.createdAt));
	}

	async update(
		id: string,
		data: Partial<Pick<Schedule, 'title' | 'preferences'>>
	): Promise<Schedule | null> {
		const [schedule] = await this.db
			.update(schedules)
			.set(data)
			.where(eq(schedules.id, id))
			.returning();
		return schedule || null;
	}

	async delete(id: string): Promise<boolean> {
		const result = await this.db.delete(schedules).where(eq(schedules.id, id));
		return result.rowsAffected > 0;
	}

	async updateStatus(id: string, status: string): Promise<void> {
		await this.db
			.update(schedules)
			.set({ status, updatedAt: new Date().toISOString() })
			.where(eq(schedules.id, id));
	}

	async updateIcsSlug(id: string, icsSlug: string): Promise<void> {
		await this.db
			.update(schedules)
			.set({ icsSlug, updatedAt: new Date().toISOString() })
			.where(eq(schedules.id, id));
	}
}

// Schedule Sessions Repository
export class ScheduleSessionsRepository {
	constructor(private d1Db: D1Database) {}

	private get db() {
		return createD1Db(this.d1Db);
	}

	async create(data: { scheduleId: string; currentStage?: string }): Promise<ScheduleSession> {
		const [session] = await this.db
			.insert(scheduleSessions)
			.values({
				scheduleId: data.scheduleId,
				currentStage: data.currentStage || 'goals'
			})
			.returning();
		return session;
	}

	async findById(id: string): Promise<ScheduleSession | null> {
		const [session] = await this.db
			.select()
			.from(scheduleSessions)
			.where(eq(scheduleSessions.id, id))
			.limit(1);
		return session || null;
	}

	async findByScheduleId(scheduleId: string): Promise<ScheduleSession[]> {
		return await this.db
			.select()
			.from(scheduleSessions)
			.where(eq(scheduleSessions.scheduleId, scheduleId))
			.orderBy(desc(scheduleSessions.createdAt));
	}

	async update(
		id: string,
		data: Partial<Pick<ScheduleSession, 'currentStage' | 'messagePointer'>>
	): Promise<ScheduleSession | null> {
		const [session] = await this.db
			.update(scheduleSessions)
			.set(data)
			.where(eq(scheduleSessions.id, id))
			.returning();
		return session || null;
	}

	async delete(id: string): Promise<boolean> {
		const result = await this.db.delete(scheduleSessions).where(eq(scheduleSessions.id, id));
		return result.rowsAffected > 0;
	}
}

// Questions & Answers Repository
export class QuestionsAnswersRepository {
	constructor(private d1Db: D1Database) {}

	private get db() {
		return createD1Db(this.d1Db);
	}

	async create(data: {
		scheduleSessionId: string;
		question: string;
		answer: string;
		topicTags?: string[];
		confidence?: number;
	}): Promise<QuestionAnswer> {
		const [qa] = await this.db
			.insert(questionsAnswers)
			.values({
				scheduleSessionId: data.scheduleSessionId,
				question: data.question,
				answer: data.answer,
				topicTags: data.topicTags || [],
				confidence: data.confidence || 0.5
			})
			.returning();
		return qa;
	}

	async findById(id: string): Promise<QuestionAnswer | null> {
		const [qa] = await this.db
			.select()
			.from(questionsAnswers)
			.where(eq(questionsAnswers.id, id))
			.limit(1);
		return qa || null;
	}

	async findByScheduleSessionId(scheduleSessionId: string): Promise<QuestionAnswer[]> {
		return await this.db
			.select()
			.from(questionsAnswers)
			.where(eq(questionsAnswers.scheduleSessionId, scheduleSessionId))
			.orderBy(desc(questionsAnswers.createdAt));
	}

	async update(
		id: string,
		data: Partial<Pick<QuestionAnswer, 'answer' | 'topicTags' | 'confidence'>>
	): Promise<QuestionAnswer | null> {
		const [qa] = await this.db
			.update(questionsAnswers)
			.set(data)
			.where(eq(questionsAnswers.id, id))
			.returning();
		return qa || null;
	}

	async delete(id: string): Promise<boolean> {
		const result = await this.db.delete(questionsAnswers).where(eq(questionsAnswers.id, id));
		return result.rowsAffected > 0;
	}
}

// Events Repository
export class EventsRepository {
	constructor(private d1Db: D1Database) {}

	private get db() {
		return createD1Db(this.d1Db);
	}

	async create(data: {
		scheduleId: string;
		title: string;
		description?: string;
		startTime: string;
		endTime: string;
	}): Promise<Event> {
		const [event] = await this.db
			.insert(events)
			.values({
				scheduleId: data.scheduleId,
				title: data.title,
				description: data.description,
				startTime: data.startTime,
				endTime: data.endTime
			})
			.returning();
		return event;
	}

	async findById(id: string): Promise<Event | null> {
		const [event] = await this.db.select().from(events).where(eq(events.id, id)).limit(1);
		return event || null;
	}

	async findByScheduleId(scheduleId: string): Promise<Event[]> {
		return await this.db
			.select()
			.from(events)
			.where(eq(events.scheduleId, scheduleId))
			.orderBy(events.startTime);
	}

	async update(
		id: string,
		data: Partial<Pick<Event, 'title' | 'description' | 'startTime' | 'endTime'>>
	): Promise<Event | null> {
		const [event] = await this.db.update(events).set(data).where(eq(events.id, id)).returning();
		return event || null;
	}

	async delete(id: string): Promise<boolean> {
		const result = await this.db.delete(events).where(eq(events.id, id));
		return result.rowsAffected > 0;
	}

	async deleteByScheduleId(scheduleId: string): Promise<void> {
		await this.db.delete(events).where(eq(events.scheduleId, scheduleId));
	}
}
