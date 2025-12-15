import type { CloudflareAIBinding } from '$lib/server/config/env';
import type {
	LLMMessage,
	LLMUsage,
	LLMResponse,
	LLMStreamChunk,
	LLMProviderConfig,
	LLMProvider
} from '../types';

/**
 * Cloudflare Workers AI provider implementation
 */
export class CloudflareWorkerAiProvider implements LLMProvider {
	private config: LLMProviderConfig;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	private ai?: any; // Cloudflare AI binding

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	constructor(config: LLMProviderConfig, ai?: any) {
		this.config = config;
		this.ai = ai;
	}

	async validateConfig(): Promise<boolean> {
		try {
			// For Cloudflare Workers AI, validation depends on the AI binding being available
			// and the model being accessible. We'll do a basic check.
			if (!this.ai) {
				console.error('Cloudflare AI binding not available');
				return false;
			}

			// Try to run a simple test (this might not work in all environments)
			// For now, just check if the binding exists
			return true;
		} catch (error) {
			console.error('Cloudflare Workers AI config validation failed:', error);
			return false;
		}
	}

	getProviderName(): string {
		return 'CloudflareWorkerAI';
	}

	async generate(
		messages: LLMMessage[],
		config?: Partial<LLMProviderConfig>
	): Promise<LLMResponse> {
		const mergedConfig = { ...this.config, ...config };

		if (!this.ai) {
			throw new Error('Cloudflare AI binding not available');
		}

		try {
			// Convert messages to Cloudflare Workers AI format
			const prompt = this.convertMessagesToPrompt(messages);

			const response = (await this.ai.run(mergedConfig.model, {
				prompt,
				temperature: mergedConfig.temperature ?? 0.7,
				max_tokens: mergedConfig.maxTokens ?? 1000,
				stream: false
			})) as Record<string, unknown>;

			// Cloudflare Workers AI response structure
			const content = (response.response as string) || (response.result as string) || '';

			// Estimate token usage (Cloudflare doesn't provide exact counts)
			const estimatedPromptTokens = Math.ceil(prompt.length / 4); // Rough estimate
			const estimatedCompletionTokens = Math.ceil(content.length / 4);
			const usage: LLMUsage = {
				promptTokens: estimatedPromptTokens,
				completionTokens: estimatedCompletionTokens,
				totalTokens: estimatedPromptTokens + estimatedCompletionTokens
			};

			return {
				content,
				usage,
				finishReason: 'stop' // Cloudflare doesn't provide finish reasons
			};
		} catch (error) {
			console.error('Cloudflare Workers AI generate error:', error);
			throw new Error(
				`Cloudflare Workers AI error: ${error instanceof Error ? error.message : 'Unknown error'}`
			);
		}
	}

	async *stream(
		messages: LLMMessage[],
		config?: Partial<LLMProviderConfig>
	): AsyncIterable<LLMStreamChunk> {
		const mergedConfig = { ...this.config, ...config };

		if (!this.ai) {
			throw new Error('Cloudflare AI binding not available');
		}

		try {
			// Convert messages to Cloudflare Workers AI format
			const prompt = this.convertMessagesToPrompt(messages);

			const response = await this.ai.run(mergedConfig.model, {
				prompt,
				temperature: mergedConfig.temperature ?? 0.7,
				max_tokens: mergedConfig.maxTokens ?? 1000,
				stream: true
			});

			// Cloudflare Workers AI streaming response
			let accumulatedContent = '';

			for await (const chunk of response) {
				const content = chunk.response || chunk.result || '';
				accumulatedContent += content;

				// Estimate token usage
				const estimatedPromptTokens = Math.ceil(prompt.length / 4);
				const estimatedCompletionTokens = Math.ceil(accumulatedContent.length / 4);

				const streamChunk: LLMStreamChunk = {
					content,
					usage: {
						promptTokens: estimatedPromptTokens,
						completionTokens: estimatedCompletionTokens,
						totalTokens: estimatedPromptTokens + estimatedCompletionTokens
					}
				};

				yield streamChunk;
			}
		} catch (error) {
			console.error('Cloudflare Workers AI stream error:', error);
			throw new Error(
				`Cloudflare Workers AI streaming error: ${error instanceof Error ? error.message : 'Unknown error'}`
			);
		}
	}

	/**
	 * Convert LLM messages to a prompt string for Cloudflare Workers AI
	 */
	private convertMessagesToPrompt(messages: LLMMessage[]): string {
		return messages
			.map((message) => {
				switch (message.role) {
					case 'system':
						return `System: ${message.content}`;
					case 'user':
						return `User: ${message.content}`;
					case 'assistant':
						return `Assistant: ${message.content}`;
					default:
						return message.content;
				}
			})
			.join('\n\n');
	}
}

/**
 * Factory for creating Cloudflare Workers AI providers
 */
export class CloudflareWorkerAiProviderFactory {
	createProvider(config: LLMProviderConfig, ai: CloudflareAIBinding): LLMProvider {
		return new CloudflareWorkerAiProvider(config, ai);
	}
}
