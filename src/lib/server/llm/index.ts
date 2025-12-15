/**
 * LLM Factory and Service
 *
 * Central factory for creating LLM providers and unified service interface.
 * Supports multiple providers (OpenAI, Gemini) with configurable selection.
 */

import { OpenAIProviderFactory } from './providers/openai';
import { GeminiProviderFactory } from './providers/gemini';
import { CloudflareWorkerAiProviderFactory } from './providers/cloudflareWorkerAI';
import type { LLMProvider, LLMProviderConfig, LLMProviderFactory } from './types';
import type { CloudflareAIBinding } from '../config/env';

export type LLMProviderType = 'openai' | 'gemini' | 'cloudflare-worker-ai';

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
	cloudflare?: {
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
	gemini: new GeminiProviderFactory(),
	'cloudflare-worker-ai': new CloudflareWorkerAiProviderFactory()
};

/**
 * Central LLM Factory
 *
 * Creates LLM providers based on configuration
 */
export class LLMFactory {
	constructor(
		private config: LLMConfig,
		private ai?: CloudflareAIBinding
	) {}

	/**
	 * Create an LLM provider instance
	 */
	createProvider(): LLMProvider {
		const factory = PROVIDER_FACTORIES[this.config.provider];
		console.log(factory);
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
				model: this.config.gemini.model ?? 'gemini-2.5-flash',
				temperature: this.config.defaultTemperature ?? 0.7,
				maxTokens: this.config.defaultMaxTokens ?? 1000
			};
		} else if (this.config.provider === 'cloudflare-worker-ai' && this.config.cloudflare) {
			providerConfig = {
				apiKey: '', // Not needed for Cloudflare Workers AI
				model: this.config.cloudflare.model ?? '@cf/openai/gpt-oss-20b',
				temperature: this.config.defaultTemperature ?? 0.7,
				maxTokens: this.config.defaultMaxTokens ?? 1000
			};
		} else {
			throw new Error(`Provider ${this.config.provider} not properly configured`);
		}

		// For Cloudflare Workers AI, pass the AI binding to the factory
		if (this.config.provider === 'cloudflare-worker-ai' && this.ai) {
			return factory.createProvider(providerConfig, this.ai);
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

	constructor(config: LLMConfig, ai?: CloudflareAIBinding) {
		this.factory = new LLMFactory(config, ai);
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
export function createLLMService(config: LLMConfig, ai?: CloudflareAIBinding): LLMService {
	return new LLMService(config, ai);
}
