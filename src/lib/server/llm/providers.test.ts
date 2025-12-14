/**
 * LLM Providers Integration Tests
 *
 * Tests both OpenAI and Gemini providers with actual API calls
 * to ensure they work correctly with the unified interface.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { OpenAIProvider } from './providers/openai';
import { GeminiProvider } from './providers/gemini';
import type { LLMMessage } from './types';

describe('LLM Providers Integration', () => {
	let openaiProvider: OpenAIProvider | null = null;
	let geminiProvider: GeminiProvider | null = null;

	beforeAll(() => {
		// Initialize providers only if API keys are available
		const openaiKey = process.env.OPENAI_API_KEY;
		const geminiKey = process.env.GEMINI_API_KEY;

		if (openaiKey) {
			openaiProvider = new OpenAIProvider({
				apiKey: openaiKey,
				model: 'gpt-4',
				temperature: 0.7,
				maxTokens: 100
			});
		}

		if (geminiKey) {
			geminiProvider = new GeminiProvider({
				apiKey: geminiKey,
				model: 'gemini-2.5-flash',
				temperature: 0.7,
				maxTokens: 100
			});
		}
	});

	const testMessages: LLMMessage[] = [
		{
			role: 'system',
			content: 'You are a helpful assistant. Keep responses brief and clear.'
		},
		{
			role: 'user',
			content: 'Hello! Please respond with just "Hello back!"'
		}
	];

	describe('OpenAI Provider', () => {
		it.skipIf(!openaiProvider)(
			'should generate text with OpenAI',
			async () => {
				expect(openaiProvider).toBeDefined();

				const response = await openaiProvider!.generate(testMessages);

				expect(response).toBeDefined();
				expect(response.content).toBeDefined();
				expect(typeof response.content).toBe('string');
				expect(response.content.length).toBeGreaterThan(0);
				expect(response.usage).toBeDefined();
				expect(response.usage.promptTokens).toBeGreaterThan(0);
				expect(response.usage.totalTokens).toBeGreaterThan(0);
			},
			30000
		); // 30 second timeout for API call

		it.skipIf(!openaiProvider)(
			'should stream text with OpenAI',
			async () => {
				expect(openaiProvider).toBeDefined();

				const chunks: string[] = [];
				for await (const chunk of openaiProvider!.stream(testMessages)) {
					chunks.push(chunk.content);
				}

				expect(chunks.length).toBeGreaterThan(0);
				const fullResponse = chunks.join('');
				expect(fullResponse.length).toBeGreaterThan(0);
			},
			30000
		);

		it.skipIf(!openaiProvider)('should validate configuration', async () => {
			expect(openaiProvider).toBeDefined();

			const isValid = await openaiProvider!.validateConfig();
			expect(isValid).toBe(true);
		});
	});

	describe('Gemini Provider', () => {
		it.skipIf(!geminiProvider)(
			'should generate text with Gemini',
			async () => {
				expect(geminiProvider).toBeDefined();

				const response = await geminiProvider!.generate(testMessages);

				expect(response).toBeDefined();
				expect(response.content).toBeDefined();
				expect(typeof response.content).toBe('string');
				expect(response.content.length).toBeGreaterThan(0);
				expect(response.usage).toBeDefined();
				expect(response.usage.promptTokens).toBeGreaterThan(0);
				expect(response.usage.totalTokens).toBeGreaterThan(0);
			},
			30000
		);

		it.skipIf(!geminiProvider)(
			'should stream text with Gemini',
			async () => {
				expect(geminiProvider).toBeDefined();

				const chunks: string[] = [];
				for await (const chunk of geminiProvider!.stream(testMessages)) {
					chunks.push(chunk.content);
				}

				expect(chunks.length).toBeGreaterThan(0);
				const fullResponse = chunks.join('');
				expect(fullResponse.length).toBeGreaterThan(0);
			},
			30000
		);

		it.skipIf(!geminiProvider)('should validate configuration', async () => {
			expect(geminiProvider).toBeDefined();

			const isValid = await geminiProvider!.validateConfig();
			expect(isValid).toBe(true);
		});
	});

	describe('Provider Comparison', () => {
		it.skipIf(!openaiProvider || !geminiProvider)(
			'should produce similar responses',
			async () => {
				expect(openaiProvider).toBeDefined();
				expect(geminiProvider).toBeDefined();

				const [openaiResponse, geminiResponse] = await Promise.all([
					openaiProvider!.generate(testMessages),
					geminiProvider!.generate(testMessages)
				]);

				// Both should return valid responses
				expect(openaiResponse.content).toBeDefined();
				expect(geminiResponse.content).toBeDefined();

				// Both should have usage information
				expect(openaiResponse.usage.totalTokens).toBeGreaterThan(0);
				expect(geminiResponse.usage.totalTokens).toBeGreaterThan(0);

				// Log responses for manual comparison
				console.log('OpenAI Response:', openaiResponse.content);
				console.log('Gemini Response:', geminiResponse.content);
			},
			60000
		); // 60 second timeout for both API calls
	});
});
