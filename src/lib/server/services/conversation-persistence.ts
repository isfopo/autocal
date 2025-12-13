/**
 * Conversation Persistence Service
 *
 * Manages the persistence and retrieval of conversation contexts and states
 * for the conversational engine.
 */

import { ScheduleSessionsRepository, QuestionsAnswersRepository } from '../repositories/index';
import type { D1Database } from '@cloudflare/workers-types';
import type { ConversationContext } from './conversational-engine';

export interface PersistedConversationContext {
	id: string;
	userId: string;
	scheduleId: string | null;
	currentTopic: string;
	extractedInfo: Record<string, any>;
	conversationHistory: Array<{
		role: 'user' | 'assistant';
		content: string;
		timestamp: string;
		extractedData?: Record<string, any>;
	}>;
	isComplete: boolean;
	progress: number;
	lastActivity: string;
	createdAt: string;
	updatedAt: string;
}

export class ConversationPersistenceService {
	constructor(private d1Db: D1Database) {}

	private get sessionsRepo() {
		return new ScheduleSessionsRepository(this.d1Db);
	}

	private get qaRepo() {
		return new QuestionsAnswersRepository(this.d1Db);
	}

	/**
	 * Save conversation context to database
	 */
	async saveConversationContext(context: ConversationContext): Promise<void> {
		// Save conversation history as Q&A pairs
		for (const message of context.conversationHistory.slice(-2)) {
			// Save last 2 messages
			if (message.role === 'user') {
				await this.qaRepo.create({
					scheduleSessionId: context.conversationId,
					question: context.currentTopic,
					answer: message.content,
					topicTags: [context.currentTopic],
					confidence: 1.0 // Default confidence
				});
			}
		}
	}

	/**
	 * Load conversation context from database
	 */
	async loadConversationContext(
		conversationId: string
	): Promise<PersistedConversationContext | null> {
		const session = await this.sessionsRepo.findById(conversationId);
		if (!session) return null;

		// Load Q&A history
		const qaPairs = await this.qaRepo.findByScheduleSessionId(conversationId);

		// Reconstruct conversation history from Q&A pairs
		const conversationHistory: PersistedConversationContext['conversationHistory'] = [];

		for (const qa of qaPairs) {
			conversationHistory.push({
				role: 'user',
				content: qa.answer,
				timestamp: qa.createdAt,
				extractedData: {}
			});

			// Add assistant responses (reconstructed)
			conversationHistory.push({
				role: 'assistant',
				content: `Thanks for sharing that about ${qa.topicTags?.[0] || 'your preferences'}.`,
				timestamp: qa.createdAt,
				extractedData: {}
			});
		}

		// Get schedule info
		let scheduleId: string | null = null;
		let userId = '';
		if (session.scheduleId) {
			const { SchedulesService } = await import('./schedules');
			const schedulesService = new SchedulesService(this.d1Db);
			const schedule = await schedulesService.getSchedule(session.scheduleId);
			if (schedule) {
				scheduleId = schedule.id;
				userId = schedule.userId;
			}
		}

		// Default values since we don't have metadata storage
		const extractedInfo = {};
		const currentTopic = 'goals';
		const progress = 0;
		const isComplete =
			session.currentStage === 'generating' || session.currentStage === 'completed';
		const lastActivity = session.createdAt;

		return {
			id: session.id,
			userId,
			scheduleId,
			currentTopic,
			extractedInfo,
			conversationHistory,
			isComplete,
			progress,
			lastActivity,
			createdAt: session.createdAt,
			updatedAt: session.updatedAt
		};
	}

	/**
	 * Mark conversation as complete
	 */
	async markComplete(conversationId: string): Promise<void> {
		await this.sessionsRepo.update(conversationId, { currentStage: 'generating' });
	}
}

// Export factory function
export function createConversationPersistenceService(d1Db: D1Database) {
	return new ConversationPersistenceService(d1Db);
}
