import OpenAI from 'openai';
import type {
	LLMMessage,
	LLMUsage,
	LLMResponse,
	LLMStreamChunk,
	LLMProviderConfig,
	LLMProvider
} from '../types';

/**
 * OpenAI provider implementation
 */
export class OpenAIProvider implements LLMProvider {
	private client: OpenAI;
	private config: LLMProviderConfig;

	constructor(config: LLMProviderConfig) {
		this.config = config;
		this.client = new OpenAI({
			apiKey: config.apiKey,
			timeout: config.timeout || 30000
		});
	}

	async validateConfig(): Promise<boolean> {
		try {
			// Try a simple API call to validate the key
			await this.client.models.list();
			return true;
		} catch (error) {
			console.error('OpenAI config validation failed:', error);
			return false;
		}
	}

	getProviderName(): string {
		return 'OpenAI';
	}

	async generate(
		messages: LLMMessage[],
		config?: Partial<LLMProviderConfig>
	): Promise<LLMResponse> {
		const mergedConfig = { ...this.config, ...config };

		try {
			const response = await this.client.chat.completions.create({
				model: mergedConfig.model,
				messages: messages.map((msg) => ({
					role: msg.role,
					content: msg.content
				})),
				temperature: mergedConfig.temperature ?? 0.7,
				max_tokens: mergedConfig.maxTokens ?? 1000,
				stream: false
			});

			const choice = response.choices[0];
			if (!choice) {
				throw new Error('No response from OpenAI');
			}

			const usage: LLMUsage = {
				promptTokens: response.usage?.prompt_tokens ?? 0,
				completionTokens: response.usage?.completion_tokens ?? 0,
				totalTokens: response.usage?.total_tokens ?? 0
			};

			return {
				content: choice.message.content || '',
				usage,
				finishReason: choice.finish_reason as 'stop' | 'length' | 'content_filter' | null
			};
		} catch (error) {
			console.error('OpenAI generate error:', error);
			throw new Error(
				`OpenAI API error: ${error instanceof Error ? error.message : 'Unknown error'}`
			);
		}
	}

	async *stream(
		messages: LLMMessage[],
		config?: Partial<LLMProviderConfig>
	): AsyncIterable<LLMStreamChunk> {
		const mergedConfig = { ...this.config, ...config };

		try {
			const stream = await this.client.chat.completions.create({
				model: mergedConfig.model,
				messages: messages.map((msg) => ({
					role: msg.role,
					content: msg.content
				})),
				temperature: mergedConfig.temperature ?? 0.7,
				max_tokens: mergedConfig.maxTokens ?? 1000,
				stream: true
			});

			for await (const chunk of stream) {
				const choice = chunk.choices[0];
				if (choice?.delta?.content) {
					yield {
						content: choice.delta.content,
						usage: chunk.usage
							? {
									promptTokens: chunk.usage.prompt_tokens,
									completionTokens: chunk.usage.completion_tokens,
									totalTokens: chunk.usage.total_tokens
								}
							: undefined,
						finishReason: choice.finish_reason as 'stop' | 'length' | 'content_filter' | null
					};
				}
			}
		} catch (error) {
			console.error('OpenAI stream error:', error);
			throw new Error(
				`OpenAI streaming error: ${error instanceof Error ? error.message : 'Unknown error'}`
			);
		}
	}
}

/**
 * Factory for creating OpenAI providers
 */
export class OpenAIProviderFactory {
	createProvider(config: LLMProviderConfig): LLMProvider {
		return new OpenAIProvider(config);
	}
}
