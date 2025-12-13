/**
 * LLM Service Integration
 *
 * Service layer that integrates LLM functionality with the application configuration
 * and provides a unified interface for schedule generation and conversation handling.
 */

import { loadAppConfig } from '../config/env';
import { createLLMService, type LLMService, type LLMConfig } from '../llm/index';
import type { LLMMessage, LLMProviderConfig } from '../llm/types';
import { createScheduleGenerationPrompt } from '../llm/prompts';

/**
 * Application LLM Service
 *
 * Integrates LLM functionality with application configuration and provides
 * high-level methods for schedule generation and conversation processing.
 */
export class ApplicationLLMService {
	private llmService: LLMService;

	constructor(config?: LLMConfig) {
		const appConfig = loadAppConfig();
		const llmConfig = config || {
			provider: appConfig.llm.provider,
			openai: appConfig.llm.openai,
			gemini: appConfig.llm.gemini,
			defaultTemperature: appConfig.llm.temperature,
			defaultMaxTokens: appConfig.llm.maxTokens
		};

		this.llmService = createLLMService(llmConfig);
	}

	/**
	 * Generate a schedule based on user interview responses
	 */
	async generateSchedule(
		userAnswers: Array<{
			question: string;
			answer: string;
			topicTags?: string[];
		}>,
		preferences?: Record<string, unknown>
	): Promise<string> {
		const prompt = createScheduleGenerationPrompt({
			userAnswers,
			preferences
		});

		const messages: LLMMessage[] = [
			{
				role: 'system',
				content: 'You are an expert AI assistant specializing in creating personalized schedules.'
			},
			{
				role: 'user',
				content: prompt
			}
		];

		return await this.llmService.generate(messages);
	}

	/**
	 * Stream schedule generation for real-time updates
	 */
	async *streamScheduleGeneration(
		userAnswers: Array<{
			question: string;
			answer: string;
			topicTags?: string[];
		}>,
		preferences?: Record<string, unknown>
	): AsyncGenerator<string, void, unknown> {
		const prompt = createScheduleGenerationPrompt({
			userAnswers,
			preferences
		});

		const messages: LLMMessage[] = [
			{
				role: 'system',
				content: 'You are an expert AI assistant specializing in creating personalized schedules.'
			},
			{
				role: 'user',
				content: prompt
			}
		];

		yield* this.llmService.stream(messages);
	}

	/**
	 * Process a conversation message and generate a response
	 */
	async processConversation(
		userMessage: string,
		conversationHistory: Array<{
			role: 'user' | 'assistant';
			content: string;
		}> = []
	): Promise<string> {
		const messages: LLMMessage[] = [
			{
				role: 'system',
				content: 'You are a helpful AI assistant for schedule planning and time management.'
			},
			...conversationHistory.map((msg) => ({
				role: msg.role,
				content: msg.content
			})),
			{
				role: 'user',
				content: userMessage
			}
		];

		return await this.llmService.generate(messages);
	}

	/**
	 * Get the current LLM provider being used
	 */
	getCurrentProvider(): string {
		return this.llmService.getCurrentProvider();
	}

	/**
	 * Switch to a different LLM provider
	 */
	switchProvider(provider: 'openai' | 'gemini'): void {
		this.llmService.switchProvider(provider);
	}

	/**
	 * Get available LLM providers
	 */
	getAvailableProviders(): string[] {
		return this.llmService.getAvailableProviders();
	}

	/**
	 * Generate text using the configured provider (low-level access)
	 */
	async generate(messages: LLMMessage[], config?: Partial<LLMProviderConfig>): Promise<string> {
		return await this.llmService.generate(messages, config);
	}

	/**
	 * Low-level access to the underlying LLM service for advanced use cases
	 */
	getLLMService(): LLMService {
		return this.llmService;
	}
}

// Note: No longer using singleton to ensure fresh environment config

/**
 * Get or create the application LLM service singleton
 */
export function getApplicationLLMService(): ApplicationLLMService {
	// Always create a new instance to ensure fresh configuration
	// This prevents caching of environment variables
	return new ApplicationLLMService();
}

/**
 * Create an application LLM service with custom configuration
 * @deprecated Use getApplicationLLMService() instead for automatic config loading
 */
export function initializeApplicationLLMService(config: LLMConfig): ApplicationLLMService {
	return new ApplicationLLMService(config);
}
