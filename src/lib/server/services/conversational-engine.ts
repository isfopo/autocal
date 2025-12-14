/**
 * Conversational Engine
 *
 * Advanced conversational AI for schedule generation that uses natural language
 * processing to understand user responses, maintain context, and generate
 * dynamic follow-up questions.
 */

import { getApplicationLLMService } from './llm';
import { SchedulesService } from './schedules';
import { ScheduleSessionsRepository, QuestionsAnswersRepository } from '../repositories';
import type { LLMMessage } from '../llm/types';
import type { D1Database } from '@cloudflare/workers-types';
import type { AppConfig } from '../config/env';

export interface ConversationContext {
	conversationId: string;
	userId: string;
	scheduleId: string | null;
	currentTopic: string;
	extractedInfo: Record<string, any>;
	conversationHistory: Array<{
		role: 'user' | 'assistant';
		content: string;
		timestamp: Date;
		extractedData?: Record<string, any>;
	}>;
	isComplete: boolean;
	progress: number;
	lastActivity: Date;
}

export interface ConversationResponse {
	message: string;
	isComplete: boolean;
	progress: number;
	extractedData?: Record<string, any>;
	nextTopic?: string;
}

export interface UserResponseAnalysis {
	understood: boolean;
	extractedData: Record<string, any>;
	confidence: number;
	clarificationNeeded: boolean;
	clarificationQuestion?: string;
	topicCompleted: boolean;
	nextTopic?: string;
}

export class ConversationalEngine {
	constructor(
		private d1Db: D1Database,
		private config: AppConfig
	) {}

	private get llmService() {
		return getApplicationLLMService(this.config.llm);
	}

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
	 * Validate that a user exists in the database
	 */
	private async validateUserExists(userId: string): Promise<void> {
		const { createD1Db } = await import('../db');
		const { users } = await import('../db/schema');
		const { eq } = await import('drizzle-orm');

		const db = createD1Db(this.d1Db);
		const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);

		if (!user) {
			throw new Error('User not found');
		}
	}

	/**
	 * Start a new conversational session
	 */
	async startConversation(userId: string, scheduleId?: string): Promise<ConversationContext> {
		// Validate that the user exists
		await this.validateUserExists(userId);

		// Create or get schedule
		let schedule;
		if (scheduleId) {
			schedule = await this.schedulesService.getSchedule(scheduleId);
			if (!schedule || schedule.userId !== userId) {
				throw new Error('Schedule not found or access denied');
			}
		} else {
			// Create schedule without initial session (we'll create it below)
			schedule = await this.schedulesService.createScheduleWithoutSession(userId, 'New Schedule');
		}

		// Create schedule session
		const session = await this.sessionsRepo.create({
			scheduleId: schedule.id,
			currentStage: 'collecting'
		});

		const now = new Date();

		return {
			conversationId: session.id,
			userId,
			scheduleId: schedule.id,
			currentTopic: 'goals',
			extractedInfo: {},
			conversationHistory: [],
			isComplete: false,
			progress: 0,
			lastActivity: now
		};
	}

	/**
	 * Process a user response and generate the next conversational response
	 */
	async processUserResponse(
		context: ConversationContext,
		userMessage: string
	): Promise<{
		response: ConversationResponse;
		updatedContext: ConversationContext;
	}> {
		const now = new Date();

		// Add user message to history
		const userMessageEntry = {
			role: 'user' as const,
			content: userMessage,
			timestamp: now
		};

		const updatedHistory = [...context.conversationHistory, userMessageEntry];

		// Analyze the user response
		const analysis = await this.analyzeUserResponse(userMessage, context);

		// Update extracted information
		const updatedExtractedInfo = {
			...context.extractedInfo,
			...analysis.extractedData
		};

		// Store Q&A in database
		await this.qaRepo.create({
			scheduleSessionId: context.conversationId,
			question: context.currentTopic,
			answer: userMessage,
			topicTags: undefined,
			confidence: analysis.confidence
		});

		// Determine if conversation is complete
		const progress = this.calculateProgress(updatedExtractedInfo);
		const isComplete = progress >= 100;

		let response: ConversationResponse;
		let nextTopic = context.currentTopic;

		if (isComplete) {
			response = {
				message:
					'Perfect! I have all the information I need to create your personalized schedule. Let me generate that for you now...',
				isComplete: true,
				progress: 100,
				extractedData: updatedExtractedInfo
			};

			// Mark session as complete
			await this.sessionsRepo.update(context.conversationId, {
				currentStage: 'generating'
			});
			if (context.scheduleId) {
				await this.schedulesService.updateScheduleStatus(context.scheduleId, 'generating');
			}
		} else {
			// Generate next conversational response
			if (analysis.clarificationNeeded && analysis.clarificationQuestion) {
				response = {
					message: analysis.clarificationQuestion,
					isComplete: false,
					progress,
					extractedData: analysis.extractedData
				};
			} else {
				// Determine next topic
				nextTopic =
					analysis.nextTopic || this.getNextTopic(context.currentTopic, updatedExtractedInfo);

				const nextMessage = await this.generateNextMessage(
					nextTopic,
					updatedExtractedInfo,
					updatedHistory
				);

				response = {
					message: nextMessage,
					isComplete: false,
					progress,
					extractedData: analysis.extractedData,
					nextTopic
				};
			}
		}

		// Add assistant response to history
		const assistantMessageEntry = {
			role: 'assistant' as const,
			content: response.message,
			timestamp: new Date(),
			extractedData: analysis.extractedData
		};

		const finalHistory = [...updatedHistory, assistantMessageEntry];

		const updatedContext: ConversationContext = {
			...context,
			currentTopic: nextTopic,
			extractedInfo: updatedExtractedInfo,
			conversationHistory: finalHistory,
			isComplete,
			progress,
			lastActivity: now
		};

		return { response, updatedContext };
	}

	/**
	 * Validate and clarify user responses when needed
	 */
	async validateAndClarifyResponse(
		userMessage: string,
		context: ConversationContext,
		analysis: UserResponseAnalysis
	): Promise<{ needsClarification: boolean; clarificationMessage?: string }> {
		// If analysis indicates clarification is needed, generate a clarification message
		if (analysis.clarificationNeeded && analysis.clarificationQuestion) {
			return {
				needsClarification: true,
				clarificationMessage: analysis.clarificationQuestion
			};
		}

		// Additional validation logic
		if (analysis.confidence < 0.6) {
			// Low confidence - ask for clarification
			const clarificationPrompt = `The user's response seems unclear or incomplete. Current topic: ${context.currentTopic}.
User said: "${userMessage}"

Generate a brief, friendly clarification question to help understand better.`;

			const messages: LLMMessage[] = [{ role: 'system', content: clarificationPrompt }];

			try {
				const clarification = await this.llmService.generate(messages);
				return {
					needsClarification: true,
					clarificationMessage: clarification
				};
			} catch (error) {
				console.error('Failed to generate clarification:', error);
			}
		}

		return { needsClarification: false };
	}

	/**
	 * Analyze user response using LLM to extract structured information
	 */
	private async analyzeUserResponse(
		userMessage: string,
		context: ConversationContext
	): Promise<UserResponseAnalysis> {
		const systemPrompt = `You are an expert at analyzing user responses in a schedule planning conversation.

Your task is to:
1. Extract structured information from the user's response
2. Determine if the response is clear and complete
3. Identify if clarification is needed
4. Assess confidence in the extracted information
5. Suggest the next topic to discuss

Current topic: ${context.currentTopic}
Previously extracted information: ${JSON.stringify(context.extractedInfo, null, 2)}

Return a JSON object with this structure:
{
  "understood": boolean,
  "extractedData": { /* structured data extracted from response */ },
  "confidence": number (0-1),
  "clarificationNeeded": boolean,
  "clarificationQuestion": "string or null",
  "topicCompleted": boolean,
  "nextTopic": "string or null"
}`;

		const messages: LLMMessage[] = [
			{ role: 'system', content: systemPrompt },
			{ role: 'user', content: userMessage }
		];

		try {
			const llmResponse = await this.llmService.generate(messages);
			const analysis = JSON.parse(llmResponse);

			return {
				understood: analysis.understood ?? false,
				extractedData: analysis.extractedData ?? {},
				confidence: analysis.confidence ?? 0,
				clarificationNeeded: analysis.clarificationNeeded ?? false,
				clarificationQuestion: analysis.clarificationQuestion || undefined,
				topicCompleted: analysis.topicCompleted ?? false,
				nextTopic: analysis.nextTopic || undefined
			};
		} catch (error) {
			console.error('Failed to analyze user response:', error);
			// Fallback analysis
			return {
				understood: true,
				extractedData: { rawResponse: userMessage },
				confidence: 0.5,
				clarificationNeeded: false,
				topicCompleted: true,
				nextTopic: this.getNextTopic(context.currentTopic, context.extractedInfo)
			};
		}
	}

	/**
	 * Generate the next conversational message based on context
	 */
	private async generateNextMessage(
		topic: string,
		extractedInfo: Record<string, any>,
		conversationHistory: ConversationContext['conversationHistory']
	): Promise<string> {
		const recentHistory = conversationHistory.slice(-6); // Last 3 exchanges

		const contextSummary = recentHistory.map((msg) => `${msg.role}: ${msg.content}`).join('\n');

		const systemPrompt = `You are a friendly, conversational AI assistant helping someone create a personalized schedule.

Current topic: ${topic}
Extracted information so far: ${JSON.stringify(extractedInfo, null, 2)}

Recent conversation:
${contextSummary}

Generate a natural, conversational follow-up question or statement about the ${topic} topic.
Keep it engaging and conversational, not like a questionnaire.
If this topic seems complete, naturally transition to the next logical topic.`;

		const messages: LLMMessage[] = [
			{ role: 'system', content: systemPrompt },
			{
				role: 'user',
				content: 'Generate the next conversational message for this schedule planning session.'
			}
		];

		try {
			return await this.llmService.generate(messages);
		} catch (error) {
			console.error('Failed to generate next message:', error);
			// Fallback messages based on topic
			const fallbacks: Record<string, string> = {
				goals:
					"That's interesting! What specific outcomes are you hoping to achieve with this goal?",
				constraints:
					'Thanks for sharing that. When during the day do you usually feel most productive?',
				routine: 'I see. How do you typically start and end your day?',
				habits: 'Interesting! What activities help you relax and recharge?',
				default: "Tell me more about how you'd like to structure your time."
			};
			return fallbacks[topic] || fallbacks.default;
		}
	}

	/**
	 * Calculate conversation progress based on extracted information
	 */
	private calculateProgress(extractedInfo: Record<string, any>): number {
		const requiredTopics = ['goals', 'constraints', 'routine', 'habits', 'preferences'];
		const completedTopics = requiredTopics.filter((topic) =>
			Object.keys(extractedInfo).some((key) => key.includes(topic))
		);

		const baseProgress = (completedTopics.length / requiredTopics.length) * 100;

		// Add bonus for detailed information
		const detailBonus = Math.min(Object.keys(extractedInfo).length * 2, 20);

		return Math.min(baseProgress + detailBonus, 100);
	}

	/**
	 * Determine the next topic to discuss
	 */
	private getNextTopic(currentTopic: string, extractedInfo: Record<string, any>): string {
		const topicSequence = ['goals', 'constraints', 'routine', 'habits', 'preferences'];

		// Find current topic index
		const currentIndex = topicSequence.indexOf(currentTopic);
		if (currentIndex === -1) return 'goals';

		// Check if we have enough info for current topic
		const hasEnoughInfo = this.hasSufficientInfoForTopic(currentTopic, extractedInfo);

		if (hasEnoughInfo && currentIndex < topicSequence.length - 1) {
			return topicSequence[currentIndex + 1];
		}

		// Stay on current topic if we need more info
		return currentTopic;
	}

	/**
	 * Check if we have sufficient information for a topic
	 */
	private hasSufficientInfoForTopic(topic: string, extractedInfo: Record<string, any>): boolean {
		const topicKeys = Object.keys(extractedInfo).filter((key) => key.includes(topic));
		return topicKeys.length >= 2; // At least 2 pieces of information per topic
	}

	/**
	 * Load conversation context from database
	 */
	async loadConversation(conversationId: string): Promise<ConversationContext | null> {
		const session = await this.sessionsRepo.findById(conversationId);
		if (!session) return null;

		// Load Q&A pairs
		const qaPairs = await this.qaRepo.findByScheduleSessionId(conversationId);

		// Reconstruct extracted info from Q&A
		const extractedInfo: Record<string, any> = {};
		const conversationHistory: ConversationContext['conversationHistory'] = [];

		for (const qa of qaPairs) {
			// Add to history
			conversationHistory.push({
				role: 'user',
				content: qa.answer,
				timestamp: new Date(qa.createdAt),
				extractedData: {} // Would need to store this separately
			});

			// Add to extracted info (simplified reconstruction)
			if (qa.topicTags && qa.topicTags.length > 0) {
				const topic = qa.topicTags[0];
				if (!extractedInfo[topic]) extractedInfo[topic] = [];
				extractedInfo[topic].push(qa.answer);
			}
		}

		// Get schedule info
		const schedule = await this.schedulesService.getSchedule(session.scheduleId);

		return {
			conversationId: session.id,
			userId: schedule?.userId || '',
			scheduleId: session.scheduleId,
			currentTopic: 'goals', // Would need to store this
			extractedInfo,
			conversationHistory,
			isComplete: session.currentStage === 'generating' || session.currentStage === 'completed',
			progress: this.calculateProgress(extractedInfo),
			lastActivity: new Date(session.createdAt)
		};
	}
}

// Export singleton instance
export function createConversationalEngine(d1Db: D1Database, config: AppConfig) {
	return new ConversationalEngine(d1Db, config);
}
