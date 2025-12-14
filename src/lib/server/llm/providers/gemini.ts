import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import type {
	LLMMessage,
	LLMUsage,
	LLMResponse,
	LLMStreamChunk,
	LLMProviderConfig,
	LLMProvider
} from '../types';

/**
 * Gemini provider implementation using Google Generative AI
 */
export class GeminiProvider implements LLMProvider {
	private client: GoogleGenerativeAI;
	private config: LLMProviderConfig;

	constructor(config: LLMProviderConfig) {
		this.config = config;
		this.client = new GoogleGenerativeAI(config.apiKey);
	}

	async validateConfig(): Promise<boolean> {
		try {
			// Try to create a model to validate the API key
			this.client.getGenerativeModel({ model: 'gemini-2.5-flash' });
			// Simple validation - if we can create a model without error, config is likely valid
			return true;
		} catch (error) {
			console.error('Gemini config validation failed:', error);
			return false;
		}
	}

	getProviderName(): string {
		return 'Gemini';
	}

	async generate(
		messages: LLMMessage[],
		config?: Partial<LLMProviderConfig>
	): Promise<LLMResponse> {
		const mergedConfig = { ...this.config, ...config };

		try {
			const model = this.client.getGenerativeModel({
				model: mergedConfig.model,
				generationConfig: {
					temperature: mergedConfig.temperature ?? 0.7,
					maxOutputTokens: mergedConfig.maxTokens ?? 1000
				},
				safetySettings: [
					{
						category: HarmCategory.HARM_CATEGORY_HARASSMENT,
						threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
					},
					{
						category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
						threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
					},
					{
						category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
						threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
					},
					{
						category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
						threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
					}
				]
			});

			// Convert messages to Gemini format
			const history = messages.slice(0, -1).map((msg) => ({
				role: msg.role === 'assistant' ? 'model' : 'user',
				parts: [{ text: msg.content }]
			}));

			const lastMessage = messages[messages.length - 1];
			const chat = model.startChat({
				history: history.length > 0 ? history : undefined
			});

			const result = await chat.sendMessage(lastMessage.content);
			const response = result.response;

			// Gemini doesn't provide detailed token usage in the same way
			// We'll estimate based on character count (rough approximation)
			const promptChars = messages.reduce((sum, msg) => sum + msg.content.length, 0);
			const completionChars = response.text().length;

			const usage: LLMUsage = {
				promptTokens: Math.ceil(promptChars / 4), // Rough estimate: ~4 chars per token
				completionTokens: Math.ceil(completionChars / 4),
				totalTokens: Math.ceil((promptChars + completionChars) / 4)
			};

			return {
				content: response.text(),
				usage,
				finishReason: 'stop' // Gemini doesn't expose finish reasons in the same way
			};
		} catch (error) {
			console.error('Gemini generate error:', error);
			throw new Error(
				`Gemini API error: ${error instanceof Error ? error.message : 'Unknown error'}`
			);
		}
	}

	async *stream(
		messages: LLMMessage[],
		config?: Partial<LLMProviderConfig>
	): AsyncIterable<LLMStreamChunk> {
		const mergedConfig = { ...this.config, ...config };

		try {
			const model = this.client.getGenerativeModel({
				model: mergedConfig.model,
				generationConfig: {
					temperature: mergedConfig.temperature ?? 0.7,
					maxOutputTokens: mergedConfig.maxTokens ?? 1000
				},
				safetySettings: [
					{
						category: HarmCategory.HARM_CATEGORY_HARASSMENT,
						threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
					},
					{
						category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
						threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
					},
					{
						category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
						threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
					},
					{
						category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
						threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
					}
				]
			});

			// Convert messages to Gemini format
			const history = messages.slice(0, -1).map((msg) => ({
				role: msg.role === 'assistant' ? 'model' : 'user',
				parts: [{ text: msg.content }]
			}));

			const lastMessage = messages[messages.length - 1];
			const chat = model.startChat({
				history: history.length > 0 ? history : undefined
			});

			const streamingResponse = await chat.sendMessageStream(lastMessage.content);

			let totalContent = '';
			for await (const chunk of streamingResponse.stream) {
				const chunkText = chunk.text();
				totalContent += chunkText;

				// Estimate token usage for streaming
				const promptChars = messages.reduce((sum, msg) => sum + msg.content.length, 0);
				const completionChars = totalContent.length;

				const usage: Partial<LLMUsage> = {
					promptTokens: Math.ceil(promptChars / 4),
					completionTokens: Math.ceil(completionChars / 4),
					totalTokens: Math.ceil((promptChars + completionChars) / 4)
				};

				yield {
					content: chunkText,
					usage
				};
			}

			// Final chunk with finish reason
			const finalUsage: LLMUsage = {
				promptTokens: Math.ceil(messages.reduce((sum, msg) => sum + msg.content.length, 0) / 4),
				completionTokens: Math.ceil(totalContent.length / 4),
				totalTokens: Math.ceil(
					(messages.reduce((sum, msg) => sum + msg.content.length, 0) + totalContent.length) / 4
				)
			};

			yield {
				content: '',
				usage: finalUsage,
				finishReason: 'stop'
			};
		} catch (error) {
			console.error('Gemini stream error:', error);
			throw new Error(
				`Gemini streaming error: ${error instanceof Error ? error.message : 'Unknown error'}`
			);
		}
	}
}

/**
 * Factory for creating Gemini providers
 */
export class GeminiProviderFactory {
	createProvider(config: LLMProviderConfig): LLMProvider {
		return new GeminiProvider(config);
	}
}
