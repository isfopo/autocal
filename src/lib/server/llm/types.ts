/**
 * LLM Abstraction Layer
 *
 * Provides a unified interface for different LLM providers (OpenAI, Anthropic, etc.)
 * with consistent error handling, token tracking, and response validation.
 */

import type { CloudflareAIBinding } from '../config/env';

export interface LLMMessage {
	role: 'system' | 'user' | 'assistant';
	content: string;
}

export interface LLMUsage {
	promptTokens: number;
	completionTokens: number;
	totalTokens: number;
}

export interface LLMResponse {
	content: string;
	usage: LLMUsage;
	finishReason?: 'stop' | 'length' | 'content_filter' | null;
}

export interface LLMStreamChunk {
	content: string;
	usage?: Partial<LLMUsage>;
	finishReason?: 'stop' | 'length' | 'content_filter' | null;
}

export interface LLMProviderConfig {
	apiKey: string;
	model: string;
	temperature?: number;
	maxTokens?: number;
	timeout?: number;
}

export interface LLMProvider {
	/**
	 * Generate a complete response for the given messages
	 */
	generate(messages: LLMMessage[], config?: Partial<LLMProviderConfig>): Promise<LLMResponse>;

	/**
	 * Stream response chunks as they become available
	 */
	stream(
		messages: LLMMessage[],
		config?: Partial<LLMProviderConfig>
	): AsyncIterable<LLMStreamChunk>;

	/**
	 * Validate that the provider is properly configured
	 */
	validateConfig(): Promise<boolean>;

	/**
	 * Get the provider name for logging/metrics
	 */
	getProviderName(): string;
}

export interface LLMProviderFactory {
	createProvider(config: LLMProviderConfig, ai?: CloudflareAIBinding): LLMProvider;
}
