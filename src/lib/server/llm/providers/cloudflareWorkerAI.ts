import type { Ai, AiModels } from '@cloudflare/workers-types';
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
	constructor(
		private config: LLMProviderConfig,
		private ai?: Ai
	) {}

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
			// Use messages format for chat models - Cloudflare AI expects either messages OR prompt, not both
			const response = (await this.ai.run(mergedConfig.model as keyof AiModels, {
				messages,
				stream: false
			})) as Record<string, unknown>;

			// Cloudflare Workers AI response structure
			const content = (response.response as string) || (response.result as string) || '';

			// Estimate token usage (Cloudflare doesn't provide exact counts)
			const promptText = messages.map((m) => m.content).join(' ');
			const estimatedPromptTokens = Math.ceil(promptText.length / 4); // Rough estimate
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
			const response = await this.ai.run(mergedConfig.model as keyof AiModels, {
				messages,
				stream: true
			});

			// Cloudflare Workers AI streaming response
			let accumulatedContent = '';
			const promptText = messages.map((m) => m.content).join(' ');

			for await (const chunk of response) {
				const content = (chunk.response as string) || (chunk.result as string) || '';
				accumulatedContent += content;

				// Estimate token usage
				const estimatedPromptTokens = Math.ceil(promptText.length / 4);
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
}

/**
 * Factory for creating Cloudflare Workers AI providers
 */
export class CloudflareWorkerAiProviderFactory {
	createProvider(config: LLMProviderConfig, ai: Ai): LLMProvider {
		return new CloudflareWorkerAiProvider(config, ai);
	}
}
