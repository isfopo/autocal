import { eq, desc } from 'drizzle-orm';
import { db } from '../db/sqlite';
import { schedules, scheduleSessions, questionsAnswers, events } from '../db/schema';
import type { InferSelectModel } from 'drizzle-orm';

type Schedule = InferSelectModel<typeof schedules>;
type ScheduleSession = InferSelectModel<typeof scheduleSessions>;
type QuestionAnswer = InferSelectModel<typeof questionsAnswers>;
type Event = InferSelectModel<typeof events>;

// Schedules Repository
export class SchedulesRepository {
	async create(data: {
		userId: string;
		title?: string;
		preferences?: Record<string, unknown>;
	}): Promise<Schedule> {
		const [schedule] = await db()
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
		const [schedule] = await db().select().from(schedules).where(eq(schedules.id, id));
		return schedule || null;
	}

	async findByUserId(userId: string): Promise<Schedule[]> {
		return db()
			.select()
			.from(schedules)
			.where(eq(schedules.userId, userId))
			.orderBy(desc(schedules.createdAt));
	}

	async updateStatus(id: string, status: string): Promise<void> {
		await db()
			.update(schedules)
			.set({ status, updatedAt: new Date().toISOString() })
			.where(eq(schedules.id, id));
	}

	async updateIcsSlug(id: string, icsSlug: string): Promise<void> {
		await db()
			.update(schedules)
			.set({ icsSlug, updatedAt: new Date().toISOString() })
			.where(eq(schedules.id, id));
	}
}

// Schedule Sessions Repository
export class ScheduleSessionsRepository {
	async create(data: { scheduleId: string; currentStage?: string }): Promise<ScheduleSession> {
		const [session] = await db()
			.insert(scheduleSessions)
			.values({
				scheduleId: data.scheduleId,
				currentStage: data.currentStage || 'collecting'
			})
			.returning();
		return session;
	}

	async findById(id: string): Promise<ScheduleSession | null> {
		const [session] = await db().select().from(scheduleSessions).where(eq(scheduleSessions.id, id));
		return session || null;
	}

	async findByScheduleId(scheduleId: string): Promise<ScheduleSession[]> {
		return db()
			.select()
			.from(scheduleSessions)
			.where(eq(scheduleSessions.scheduleId, scheduleId))
			.orderBy(desc(scheduleSessions.createdAt));
	}

	async updateStage(id: string, stage: string): Promise<void> {
		await db()
			.update(scheduleSessions)
			.set({ currentStage: stage, updatedAt: new Date().toISOString() })
			.where(eq(scheduleSessions.id, id));
	}
}

// Questions & Answers Repository
export class QuestionsAnswersRepository {
	async create(data: {
		scheduleSessionId: string;
		question: string;
		answer: string;
		topicTags?: string[];
		confidence?: number;
	}): Promise<QuestionAnswer> {
		const [qa] = await db()
			.insert(questionsAnswers)
			.values({
				scheduleSessionId: data.scheduleSessionId,
				question: data.question,
				answer: data.answer,
				topicTags: data.topicTags,
				confidence: data.confidence ? data.confidence.toString() : null
			})
			.returning();
		return qa;
	}

	async findBySessionId(sessionId: string): Promise<QuestionAnswer[]> {
		return db()
			.select()
			.from(questionsAnswers)
			.where(eq(questionsAnswers.scheduleSessionId, sessionId))
			.orderBy(desc(questionsAnswers.createdAt));
	}
}

// Events Repository (optional)
export class EventsRepository {
	async create(data: {
		scheduleId: string;
		title: string;
		startTime: string;
		endTime: string;
		description?: string;
	}): Promise<Event> {
		const [event] = await db()
			.insert(events)
			.values({
				scheduleId: data.scheduleId,
				title: data.title,
				startTime: data.startTime,
				endTime: data.endTime,
				description: data.description
			})
			.returning();
		return event;
	}

	async findByScheduleId(scheduleId: string): Promise<Event[]> {
		return db()
			.select()
			.from(events)
			.where(eq(events.scheduleId, scheduleId))
			.orderBy(events.startTime);
	}

	async deleteByScheduleId(scheduleId: string): Promise<void> {
		await db().delete(events).where(eq(events.scheduleId, scheduleId));
	}
}
