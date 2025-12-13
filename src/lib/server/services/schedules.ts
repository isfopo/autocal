import {
	SchedulesRepository,
	ScheduleSessionsRepository,
	QuestionsAnswersRepository,
	EventsRepository
} from '../repositories/index';
import type { D1Database } from '@cloudflare/workers-types';

export class SchedulesService {
	constructor(private d1Db: D1Database) {}

	private get schedulesRepo() {
		return new SchedulesRepository(this.d1Db);
	}

	private get sessionsRepo() {
		return new ScheduleSessionsRepository(this.d1Db);
	}

	private get qaRepo() {
		return new QuestionsAnswersRepository(this.d1Db);
	}

	private get eventsRepo() {
		return new EventsRepository(this.d1Db);
	}

	/**
	 * Create a new schedule for a user
	 */
	async createSchedule(userId: string, title?: string, preferences?: Record<string, unknown>) {
		const schedule = await this.schedulesRepo.create({ userId, title, preferences });
		// Create initial session
		await this.sessionsRepo.create({ scheduleId: schedule.id });
		return schedule;
	}

	async createScheduleWithoutSession(
		userId: string,
		title?: string,
		preferences?: Record<string, unknown>
	) {
		return this.schedulesRepo.create({ userId, title, preferences });
	}

	/**
	 * Get schedules for a user
	 */
	async getUserSchedules(userId: string) {
		return this.schedulesRepo.findByUserId(userId);
	}

	/**
	 * Get a schedule by ID
	 */
	async getSchedule(id: string) {
		return this.schedulesRepo.findById(id);
	}

	/**
	 * Update schedule status
	 */
	async updateScheduleStatus(id: string, status: string) {
		await this.schedulesRepo.updateStatus(id, status);
	}

	/**
	 * Add a Q&A pair to the current session
	 */
	async addQuestionAnswer(
		scheduleId: string,
		question: string,
		answer: string,
		topicTags?: string[],
		confidence?: number
	) {
		const sessions = await this.sessionsRepo.findByScheduleId(scheduleId);
		if (sessions.length === 0) {
			throw new Error('No active session for schedule');
		}
		const currentSession = sessions[0]; // Most recent
		return this.qaRepo.create({
			scheduleSessionId: currentSession.id,
			question,
			answer,
			topicTags,
			confidence
		});
	}

	/**
	 * Get Q&A history for a schedule
	 */
	async getScheduleQA(scheduleId: string) {
		const sessions = await this.sessionsRepo.findByScheduleId(scheduleId);
		if (sessions.length === 0) return [];

		const qaPromises = sessions.map((session) => this.qaRepo.findByScheduleSessionId(session.id));
		const qaArrays = await Promise.all(qaPromises);
		return qaArrays.flat();
	}

	/**
	 * Transition schedule to preview status
	 */
	async markAsPreview(scheduleId: string) {
		await this.updateScheduleStatus(scheduleId, 'preview');
	}

	/**
	 * Transition schedule to approved status
	 */
	async approveSchedule(scheduleId: string) {
		await this.updateScheduleStatus(scheduleId, 'approved');
	}

	/**
	 * Set ICS slug for approved schedule
	 */
	async setIcsSlug(scheduleId: string, icsSlug: string) {
		await this.schedulesRepo.updateIcsSlug(scheduleId, icsSlug);
	}

	/**
	 * Get events for a schedule (for preview)
	 */
	async getScheduleEvents(scheduleId: string) {
		return this.eventsRepo.findByScheduleId(scheduleId);
	}

	/**
	 * Replace events for a schedule (e.g., after regeneration)
	 */
	async replaceScheduleEvents(
		scheduleId: string,
		events: Array<{ title: string; startTime: string; endTime: string; description?: string }>
	) {
		await this.eventsRepo.deleteByScheduleId(scheduleId);
		const eventPromises = events.map((event) =>
			this.eventsRepo.create({
				scheduleId,
				...event
			})
		);
		await Promise.all(eventPromises);
	}
}
