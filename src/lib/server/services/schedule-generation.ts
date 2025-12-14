/**
 * Schedule Generation Service
 *
 * Handles the generation of schedules using LLM services based on user interview data.
 * Integrates with conversation data and schedule management.
 */

import { type LLMConfig } from '../llm/index';
import { getApplicationLLMService } from './llm';
import { SchedulesService } from './schedules';
import { ConversationService } from './conversation';
import type { D1Database } from '@cloudflare/workers-types';
import type { CloudflareAIBinding } from '../config/env';

export interface ScheduleGenerationOptions {
	userId: string;
	scheduleId?: string;
	conversationId: string;
	preferences?: Record<string, unknown>;
}

export interface GeneratedSchedule {
	events: Array<{
		title: string;
		startTime: string;
		endTime: string;
		description?: string;
		category?: string;
	}>;
	metadata: {
		totalHours: number;
		workHours: number;
		personalHours: number;
		sleepHours: number;
		flexibleHours: number;
	};
}

export class ScheduleGenerationService {
	constructor(
		private d1Db: D1Database,
		private config: LLMConfig,
		private ai?: CloudflareAIBinding
	) {}

	private get llmService() {
		return getApplicationLLMService(this.config, this.ai);
	}

	private get schedulesService() {
		return new SchedulesService(this.d1Db);
	}

	private get conversationService() {
		return new ConversationService(this.d1Db);
	}

	/**
	 * Generate a schedule from conversation data
	 */
	async generateSchedule(options: ScheduleGenerationOptions): Promise<GeneratedSchedule> {
		const { scheduleId, conversationId, preferences } = options;

		// Get conversation data
		const conversationData = await this.conversationService.getConversationData(conversationId);

		// Prepare user answers for LLM
		const userAnswers = Object.entries(conversationData).flatMap(([category, questions]) =>
			Object.entries(questions as Record<string, string>).map(([questionId, answer]) => ({
				question: questionId, // This should ideally be the full question text
				answer,
				topicTags: [category]
			}))
		);

		// Generate schedule using LLM
		const scheduleText = await this.llmService.generateSchedule(userAnswers, preferences);

		// Parse and validate the generated schedule
		const generatedSchedule = this.parseScheduleResponse(scheduleText);

		// Save the generated events to the database
		if (scheduleId) {
			await this.schedulesService.replaceScheduleEvents(scheduleId, generatedSchedule.events);
			await this.schedulesService.markAsPreview(scheduleId);
		}

		return generatedSchedule;
	}

	/**
	 * Stream schedule generation for real-time updates
	 */
	async *streamScheduleGeneration(
		options: ScheduleGenerationOptions
	): AsyncGenerator<string, GeneratedSchedule, unknown> {
		const { conversationId, preferences } = options;

		// Get conversation data
		const conversationData = await this.conversationService.getConversationData(conversationId);

		// Prepare user answers for LLM
		const userAnswers = Object.entries(conversationData).flatMap(([category, questions]) =>
			Object.entries(questions as Record<string, string>).map(([questionId, answer]) => ({
				question: questionId,
				answer,
				topicTags: [category]
			}))
		);

		// Stream generation
		let fullResponse = '';
		for await (const chunk of this.llmService.streamScheduleGeneration(userAnswers, preferences)) {
			fullResponse += chunk;
			yield chunk;
		}

		// Parse final schedule
		const generatedSchedule = this.parseScheduleResponse(fullResponse);

		// Save to database if scheduleId provided
		if (options.scheduleId) {
			await this.schedulesService.replaceScheduleEvents(
				options.scheduleId,
				generatedSchedule.events
			);
			await this.schedulesService.markAsPreview(options.scheduleId);
		}

		return generatedSchedule;
	}

	/**
	 * Parse LLM response into structured schedule data
	 */
	private parseScheduleResponse(response: string): GeneratedSchedule {
		try {
			// Try to extract JSON from the response
			const jsonMatch = response.match(/\{[\s\S]*\}/);
			if (!jsonMatch) {
				throw new Error('No JSON found in LLM response');
			}

			const parsed = JSON.parse(jsonMatch[0]);

			// Validate the structure
			if (!parsed.events || !Array.isArray(parsed.events)) {
				throw new Error('Invalid schedule format: missing events array');
			}

			if (!parsed.metadata) {
				throw new Error('Invalid schedule format: missing metadata');
			}

			// Ensure events have required fields and proper ISO timestamps
			const validatedEvents = parsed.events.map((event: any, index: number) => {
				if (!event.title || !event.startTime || !event.endTime) {
					throw new Error(`Event ${index} missing required fields`);
				}

				// Validate ISO timestamps
				const startTime = new Date(event.startTime);
				const endTime = new Date(event.endTime);

				if (isNaN(startTime.getTime()) || isNaN(endTime.getTime())) {
					throw new Error(`Event ${index} has invalid timestamps`);
				}

				return {
					title: event.title,
					startTime: event.startTime,
					endTime: event.endTime,
					description: event.description || '',
					category: event.category || 'other'
				};
			});

			return {
				events: validatedEvents,
				metadata: {
					totalHours: parsed.metadata.totalHours || 168,
					workHours: parsed.metadata.workHours || 0,
					personalHours: parsed.metadata.personalHours || 0,
					sleepHours: parsed.metadata.sleepHours || 0,
					flexibleHours: parsed.metadata.flexibleHours || 0
				}
			};
		} catch (error) {
			console.error('Failed to parse schedule response:', error);
			throw new Error(
				`Failed to parse generated schedule: ${error instanceof Error ? error.message : 'Unknown error'}`
			);
		}
	}

	/**
	 * Regenerate an existing schedule with updated preferences
	 */
	async regenerateSchedule(
		scheduleId: string,
		conversationId: string,
		preferences?: Record<string, unknown>
	): Promise<GeneratedSchedule> {
		const schedule = await this.schedulesService.getSchedule(scheduleId);
		if (!schedule) {
			throw new Error('Schedule not found');
		}

		return this.generateSchedule({
			userId: schedule.userId,
			scheduleId,
			conversationId,
			preferences
		});
	}
}

// Export factory function
export function createScheduleGenerationService(
	d1Db: D1Database,
	config: LLMConfig,
	ai?: CloudflareAIBinding
) {
	return new ScheduleGenerationService(d1Db, config, ai);
}
