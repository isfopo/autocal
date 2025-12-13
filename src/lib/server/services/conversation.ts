/**
 * Conversation Service
 *
 * Manages the conversational flow for gathering schedule information.
 * Tracks question coverage, determines next questions to ask, and manages
 * conversation state throughout the interview process.
 */

import {
	QUESTION_CATEGORIES,
	calculateCoverage,
	isConversationComplete,
	getNextQuestionCategory,
	type Question,
	type ConversationCoverage
} from './question-taxonomy.js';
import { SchedulesService } from './schedules.js';
import { ScheduleSessionsRepository, QuestionsAnswersRepository } from '../repositories/index.js';
import type { D1Database } from '@cloudflare/workers-types';

export interface ConversationState {
	id: string;
	userId: string;
	scheduleId: string | null;
	askedQuestions: Set<string>;
	answeredQuestions: Map<string, string>;
	coverage: ConversationCoverage[];
	isComplete: boolean;
	createdAt: Date;
	updatedAt: Date;
}

export interface ConversationResponse {
	question: Question | null;
	isComplete: boolean;
	coverage: ConversationCoverage[];
	progress: number; // 0-100 percentage
}

export class ConversationService {
	constructor(private d1Db: D1Database) {}

	private get schedulesService() {
		return new SchedulesService(this.d1Db);
	}

	private get sessionsRepo() {
		return new ScheduleSessionsRepository(this.d1Db);
	}

	private get qaRepo() {
		return new QuestionsAnswersRepository(this.d1Db);
	}

	/**
	 * Start a new conversation for a user
	 */
	async startConversation(
		userId: string,
		scheduleId: string | null = null
	): Promise<ConversationState> {
		// Create or get schedule
		let schedule;
		if (scheduleId) {
			schedule = await this.schedulesService.getSchedule(scheduleId);
			if (!schedule || schedule.userId !== userId) {
				throw new Error('Schedule not found or access denied');
			}
		} else {
			// Create new schedule for conversation
			schedule = await this.schedulesService.createSchedule(userId, 'New Schedule', {});
		}

		// Create schedule session
		const session = await this.sessionsRepo.create({
			scheduleId: schedule.id,
			currentStage: 'collecting'
		});
		const now = new Date();

		return {
			id: session.id,
			userId,
			scheduleId: schedule.id,
			askedQuestions: new Set(),
			answeredQuestions: new Map(),
			coverage: this.calculateAllCoverage(new Set(), new Map()),
			isComplete: false,
			createdAt: now,
			updatedAt: now
		};
	}

	/**
	 * Get the next question to ask in the conversation
	 */
	getNextQuestion(state: ConversationState): ConversationResponse {
		if (state.isComplete) {
			return {
				question: null,
				isComplete: true,
				coverage: state.coverage,
				progress: 100
			};
		}

		const nextCategory = getNextQuestionCategory(state.coverage);
		if (!nextCategory) {
			// All categories are complete
			return {
				question: null,
				isComplete: true,
				coverage: state.coverage,
				progress: 100
			};
		}

		// Find an unasked question in this category
		const unaskedQuestions = nextCategory.questions.filter((q) => !state.askedQuestions.has(q.id));

		if (unaskedQuestions.length === 0) {
			// All questions in this category have been asked
			return {
				question: null,
				isComplete: true,
				coverage: state.coverage,
				progress: this.calculateProgress(state.coverage)
			};
		}

		// Select the first unasked question
		const nextQuestion = unaskedQuestions[0];

		return {
			question: nextQuestion,
			isComplete: false,
			coverage: state.coverage,
			progress: this.calculateProgress(state.coverage)
		};
	}

	/**
	 * Submit an answer to a question and update conversation state
	 */
	async submitAnswer(
		state: ConversationState,
		questionId: string,
		answer: string
	): Promise<ConversationState> {
		// Validate the answer if validation exists
		const question = this.findQuestionById(questionId);
		if (question?.validation && !question.validation(answer)) {
			throw new Error(`Invalid answer format for question: ${question.text}`);
		}

		// Store Q&A in database
		await this.qaRepo.create({
			scheduleSessionId: state.id,
			question: question?.text || questionId,
			answer,
			topicTags: [question?.categoryId || 'unknown']
		});

		// Update state
		const newAskedQuestions = new Set(state.askedQuestions);
		newAskedQuestions.add(questionId);

		const newAnsweredQuestions = new Map(state.answeredQuestions);
		newAnsweredQuestions.set(questionId, answer);

		const newCoverage = this.calculateAllCoverage(newAskedQuestions, newAnsweredQuestions);
		const newIsComplete = isConversationComplete(newCoverage);

		// Update session stage if complete
		if (newIsComplete) {
			await this.sessionsRepo.update(state.id, { currentStage: 'generating' });
			await this.schedulesService.updateScheduleStatus(state.scheduleId!, 'generating');
		}

		return {
			...state,
			askedQuestions: newAskedQuestions,
			answeredQuestions: newAnsweredQuestions,
			coverage: newCoverage,
			isComplete: newIsComplete,
			updatedAt: new Date()
		};
	}

	/**
	 * Load conversation state from database
	 */
	async loadConversation(conversationId: string): Promise<ConversationState | null> {
		const session = await this.sessionsRepo.findById(conversationId);
		if (!session) return null;

		// Load Q&A pairs
		const qaPairs = await this.qaRepo.findByScheduleSessionId(conversationId);

		// Reconstruct state from database
		const askedQuestions = new Set<string>();
		const answeredQuestions = new Map<string, string>();

		for (const qa of qaPairs) {
			// Try to match question text to question ID
			const question = this.findQuestionByText(qa.question);
			if (question) {
				askedQuestions.add(question.id);
				answeredQuestions.set(question.id, qa.answer);
			}
		}

		const coverage = this.calculateAllCoverage(askedQuestions, answeredQuestions);
		const isComplete = isConversationComplete(coverage);

		// Get user ID from schedule
		const schedule = await this.schedulesService.getSchedule(session.scheduleId);
		if (!schedule) throw new Error('Schedule not found');

		return {
			id: session.id,
			userId: schedule.userId,
			scheduleId: session.scheduleId,
			askedQuestions,
			answeredQuestions,
			coverage,
			isComplete,
			createdAt: new Date(session.createdAt),
			updatedAt: new Date(session.updatedAt)
		};
	}

	/**
	 * Get all conversation data for schedule generation
	 */
	async getConversationData(conversationId: string): Promise<Record<string, any>> {
		const qaPairs = await this.qaRepo.findByScheduleSessionId(conversationId);
		const data: Record<string, any> = {};

		for (const qa of qaPairs) {
			const question = this.findQuestionByText(qa.question);
			if (question) {
				const categoryKey = question.categoryId;
				if (!data[categoryKey]) {
					data[categoryKey] = {};
				}
				data[categoryKey][question.id] = qa.answer;
			}
		}

		return data;
	}

	private calculateAllCoverage(
		askedQuestions: Set<string>,
		answeredQuestions: Map<string, string>
	): ConversationCoverage[] {
		return QUESTION_CATEGORIES.map((category) => calculateCoverage(askedQuestions, category));
	}

	private calculateProgress(coverages: ConversationCoverage[]): number {
		if (coverages.length === 0) return 0;

		const totalCoverage = coverages.reduce((sum, coverage) => sum + coverage.coveragePercentage, 0);
		return Math.round(totalCoverage / coverages.length);
	}

	private findQuestionById(questionId: string): Question | undefined {
		for (const category of QUESTION_CATEGORIES) {
			const question = category.questions.find((q) => q.id === questionId);
			if (question) return question;
		}
		return undefined;
	}

	private findQuestionByText(text: string): Question | undefined {
		for (const category of QUESTION_CATEGORIES) {
			const question = category.questions.find((q) => q.text === text);
			if (question) return question;
		}
		return undefined;
	}
}

// Export factory function
export function createConversationService(d1Db: D1Database) {
	return new ConversationService(d1Db);
}
