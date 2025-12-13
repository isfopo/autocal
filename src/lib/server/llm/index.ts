/**
 * LLM Factory and Service
 *
 * Central factory for creating LLM providers and unified service interface.
 * Supports multiple providers (OpenAI, Gemini) with configurable selection.
 */

import { OpenAIProviderFactory } from './providers/openai';
import { GeminiProviderFactory } from './providers/gemini';
import type { LLMProvider, LLMProviderConfig, LLMProviderFactory } from './types';

export type LLMProviderType = 'openai' | 'gemini';

export interface LLMConfig {
	provider: LLMProviderType;
	openai?: {
		apiKey: string;
		model?: string;
	};
	gemini?: {
		apiKey: string;
		model?: string;
	};
	defaultTemperature?: number;
	defaultMaxTokens?: number;
}

/**
 * Factory registry mapping provider types to their factories
 */
const PROVIDER_FACTORIES: Record<LLMProviderType, LLMProviderFactory> = {
	openai: new OpenAIProviderFactory(),
	gemini: new GeminiProviderFactory()
};

/**
 * Central LLM Factory
 *
 * Creates LLM providers based on configuration
 */
export class LLMFactory {
	private config: LLMConfig;

	constructor(config: LLMConfig) {
		this.config = config;
	}

	/**
	 * Create an LLM provider instance
	 */
	createProvider(): LLMProvider {
		const factory = PROVIDER_FACTORIES[this.config.provider];
		if (!factory) {
			throw new Error(`Unknown LLM provider: ${this.config.provider}`);
		}

		// Build provider-specific config
		let providerConfig: LLMProviderConfig;

		if (this.config.provider === 'openai' && this.config.openai) {
			providerConfig = {
				apiKey: this.config.openai.apiKey,
				model: this.config.openai.model ?? 'gpt-4',
				temperature: this.config.defaultTemperature ?? 0.7,
				maxTokens: this.config.defaultMaxTokens ?? 1000
			};
		} else if (this.config.provider === 'gemini' && this.config.gemini) {
			providerConfig = {
				apiKey: this.config.gemini.apiKey,
				model: this.config.gemini.model ?? 'gemini-pro',
				temperature: this.config.defaultTemperature ?? 0.7,
				maxTokens: this.config.defaultMaxTokens ?? 1000
			};
		} else {
			throw new Error(`Provider ${this.config.provider} not properly configured`);
		}

		return factory.createProvider(providerConfig);
	}

	/**
	 * Get available provider types
	 */
	getAvailableProviders(): LLMProviderType[] {
		return Object.keys(PROVIDER_FACTORIES) as LLMProviderType[];
	}

	/**
	 * Update configuration
	 */
	updateConfig(config: Partial<LLMConfig>): void {
		this.config = { ...this.config, ...config };
	}
}

/**
 * LLM Service
 *
 * Unified interface for LLM operations with provider abstraction
 */
export class LLMService {
	private factory: LLMFactory;

	constructor(config: LLMConfig) {
		this.factory = new LLMFactory(config);
	}

	/**
	 * Generate text using the configured provider
	 */
	async generate(
		messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>,
		config?: Partial<LLMProviderConfig>
	): Promise<string> {
		const provider = this.factory.createProvider();
		const response = await provider.generate(messages, config);
		return response.content;
	}

	/**
	 * Stream text generation
	 */
	async *stream(
		messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>,
		config?: Partial<LLMProviderConfig>
	): AsyncGenerator<string, void, unknown> {
		const provider = this.factory.createProvider();
		const stream = provider.stream(messages, config);

		for await (const chunk of stream) {
			yield chunk.content;
		}
	}

	/**
	 * Get current provider type
	 */
	getCurrentProvider(): LLMProviderType {
		return this.factory['config'].provider;
	}

	/**
	 * Switch provider
	 */
	switchProvider(provider: LLMProviderType): void {
		this.factory.updateConfig({ provider });
	}

	/**
	 * Get available providers
	 */
	getAvailableProviders(): LLMProviderType[] {
		return this.factory.getAvailableProviders();
	}
}

/**
 * Create a new LLM service instance with the provided configuration
 * No longer using singleton to ensure fresh environment config
 */
export function createLLMService(config: LLMConfig): LLMService {
	return new LLMService(config);
}

/**
 * Get LLM service instance (legacy function for backward compatibility)
 * @deprecated Use createLLMService instead for fresh configuration
 */
export function getLLMService(config?: LLMConfig): LLMService {
	if (!config) {
		throw new Error('LLM service configuration required. Use createLLMService(config) instead.');
	}
	return new LLMService(config);
}

/**
 * Initialize LLM service (legacy function for backward compatibility)
 * @deprecated Use createLLMService instead
 */
export function initializeLLMService(config: LLMConfig): LLMService {
	return new LLMService(config);
}
