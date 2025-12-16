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
import type { Ai, D1Database } from '@cloudflare/workers-types';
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
	private ai?: any;

	constructor(
		private d1Db: D1Database,
		private config: AppConfig,
		ai?: any
	) {
		this.ai = ai;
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

	private get llmService() {
		return getApplicationLLMService(this.config.llm, this.ai);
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

			const clarification = await this.llmService.generate(messages);
			return {
				needsClarification: true,
				clarificationMessage: clarification
			};
		}

		return { needsClarification: false };
	}

	/**
	 * Robust JSON parsing with fallback extraction
	 */
	private parseJsonResponse(response: string): Record<string, any> | null {
		// First try direct parsing
		try {
			return JSON.parse(response.trim());
		} catch {
			// Try to extract JSON from the response using regex
			const jsonMatch = response.match(/\{[\s\S]*\}/);
			if (jsonMatch) {
				try {
					return JSON.parse(jsonMatch[0]);
				} catch {
					// Continue to fallback
				}
			}

			// Try to extract JSON-like content between code blocks
			const codeBlockMatch = response.match(/```(?:json)?\s*\n?(\{[\s\S]*?\})\s*\n?```/);
			if (codeBlockMatch) {
				try {
					return JSON.parse(codeBlockMatch[1]);
				} catch {
					// Continue to fallback
				}
			}

			return null;
		}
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

CRITICAL: You MUST respond with ONLY a valid JSON object. Do not include any other text, explanations, or formatting. The response must be parseable JSON.

Required JSON structure:
{
  "understood": boolean,
  "extractedData": {},
  "confidence": number,
  "clarificationNeeded": boolean,
  "clarificationQuestion": null,
  "topicCompleted": boolean,
  "nextTopic": null
}`;

		const messages: LLMMessage[] = [
			{ role: 'system', content: systemPrompt },
			{ role: 'user', content: userMessage }
		];

		let llmResponse: string;
		let analysis: Record<string, any> | null = null;

		try {
			llmResponse = await this.llmService.generate(messages);
			analysis = this.parseJsonResponse(llmResponse);
		} catch (error) {
			console.error('LLM analysis failed:', error);
			// Continue to fallback
		}

		// If parsing failed, try a second attempt with even stricter instructions
		if (!analysis) {
			console.warn('Initial JSON parsing failed, attempting retry with stricter prompt');

			const retryPrompt = `Analyze this user response and return ONLY valid JSON. No other text.

User response: "${userMessage}"
Topic: ${context.currentTopic}

Return exactly this format with no extra text:
{"understood":true,"extractedData":{},"confidence":0.8,"clarificationNeeded":false,"clarificationQuestion":null,"topicCompleted":true,"nextTopic":"goals"}`;

			try {
				const retryResponse = await this.llmService.generate([
					{ role: 'system', content: 'You must return only valid JSON. No explanations.' },
					{ role: 'user', content: retryPrompt }
				]);
				analysis = this.parseJsonResponse(retryResponse);
			} catch (error) {
				console.error('Retry JSON parsing also failed:', error);
			}
		}

		// Final fallback with sensible defaults
		if (!analysis) {
			console.warn('All JSON parsing attempts failed, using fallback analysis');
			return {
				understood: true,
				extractedData: { rawResponse: userMessage },
				confidence: 0.5,
				clarificationNeeded: false,
				topicCompleted: true,
				nextTopic: this.getNextTopic(context.currentTopic, context.extractedInfo)
			};
		}

		// Validate and sanitize the parsed analysis
		return {
			understood: typeof analysis.understood === 'boolean' ? analysis.understood : false,
			extractedData:
				typeof analysis.extractedData === 'object' && analysis.extractedData !== null
					? analysis.extractedData
					: {},
			confidence:
				typeof analysis.confidence === 'number' &&
				analysis.confidence >= 0 &&
				analysis.confidence <= 1
					? analysis.confidence
					: 0.5,
			clarificationNeeded:
				typeof analysis.clarificationNeeded === 'boolean' ? analysis.clarificationNeeded : false,
			clarificationQuestion:
				typeof analysis.clarificationQuestion === 'string' && analysis.clarificationQuestion
					? analysis.clarificationQuestion
					: undefined,
			topicCompleted:
				typeof analysis.topicCompleted === 'boolean' ? analysis.topicCompleted : false,
			nextTopic:
				typeof analysis.nextTopic === 'string' && analysis.nextTopic
					? analysis.nextTopic
					: undefined
		};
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

		return await this.llmService.generate(messages);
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
export function createConversationalEngine(d1Db: D1Database, config: AppConfig, ai?: Ai) {
	return new ConversationalEngine(d1Db, config, ai);
}
