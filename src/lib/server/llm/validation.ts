/**
 * Response validation and parsing utilities for LLM outputs
 */

export interface ValidationResult<T = any> {
	isValid: boolean;
	data?: T;
	errors: string[];
}

export interface ScheduleEvent {
	title: string;
	startTime: string;
	endTime: string;
	description?: string;
	category?: string;
}

export interface ScheduleValidationResult
	extends ValidationResult<{
		events: ScheduleEvent[];
		metadata?: {
			totalHours?: number;
			workHours?: number;
			personalHours?: number;
			sleepHours?: number;
			flexibleHours?: number;
		};
	}> {}

/**
 * Validate and parse schedule generation response
 */
export function validateScheduleResponse(content: string): ScheduleValidationResult {
	const errors: string[] = [];

	try {
		// Try to parse as JSON
		const parsed = JSON.parse(content);

		// Validate structure
		if (!parsed.events || !Array.isArray(parsed.events)) {
			errors.push('Response must contain an "events" array');
			return { isValid: false, errors };
		}

		// Validate each event
		const validEvents: ScheduleEvent[] = [];
		for (let i = 0; i < parsed.events.length; i++) {
			const event = parsed.events[i];
			const eventErrors = validateScheduleEvent(event, i);
			if (eventErrors.length > 0) {
				errors.push(...eventErrors);
			} else {
				validEvents.push(event);
			}
		}

		// Validate metadata if present
		let metadata;
		if (parsed.metadata) {
			const metadataErrors = validateScheduleMetadata(parsed.metadata);
			if (metadataErrors.length > 0) {
				errors.push(...metadataErrors);
			} else {
				metadata = parsed.metadata;
			}
		}

		if (errors.length > 0) {
			return { isValid: false, errors };
		}

		return {
			isValid: true,
			data: {
				events: validEvents,
				metadata
			},
			errors: []
		};
	} catch (error) {
		errors.push(
			`Failed to parse JSON: ${error instanceof Error ? error.message : 'Unknown error'}`
		);
		return { isValid: false, errors };
	}
}

/**
 * Validate a single schedule event
 */
function validateScheduleEvent(event: any, index: number): string[] {
	const errors: string[] = [];
	const prefix = `Event ${index + 1}:`;

	// Required fields
	if (!event.title || typeof event.title !== 'string') {
		errors.push(`${prefix} title is required and must be a string`);
	}

	if (!event.startTime || typeof event.startTime !== 'string') {
		errors.push(`${prefix} startTime is required and must be a string`);
	} else if (!isValidISO8601(event.startTime)) {
		errors.push(`${prefix} startTime must be a valid ISO 8601 date string`);
	}

	if (!event.endTime || typeof event.endTime !== 'string') {
		errors.push(`${prefix} endTime is required and must be a string`);
	} else if (!isValidISO8601(event.endTime)) {
		errors.push(`${prefix} endTime must be a valid ISO 8601 date string`);
	}

	// Optional fields validation
	if (event.description !== undefined && typeof event.description !== 'string') {
		errors.push(`${prefix} description must be a string if provided`);
	}

	if (event.category !== undefined && typeof event.category !== 'string') {
		errors.push(`${prefix} category must be a string if provided`);
	}

	// Logical validation
	if (event.startTime && event.endTime && new Date(event.startTime) >= new Date(event.endTime)) {
		errors.push(`${prefix} startTime must be before endTime`);
	}

	return errors;
}

/**
 * Validate schedule metadata
 */
function validateScheduleMetadata(metadata: any): string[] {
	const errors: string[] = [];

	const numericFields = ['totalHours', 'workHours', 'personalHours', 'sleepHours', 'flexibleHours'];

	for (const field of numericFields) {
		if (metadata[field] !== undefined) {
			if (typeof metadata[field] !== 'number' || metadata[field] < 0) {
				errors.push(`metadata.${field} must be a non-negative number if provided`);
			}
		}
	}

	return errors;
}

/**
 * Validate conversation response (next question)
 */
export interface ConversationValidationResult
	extends ValidationResult<{
		question: string;
		topic: string;
		followUp: boolean;
		reasoning: string;
	}> {}

/**
 * Validate and parse conversation response
 */
export function validateConversationResponse(content: string): ConversationValidationResult {
	const errors: string[] = [];

	try {
		const parsed = JSON.parse(content);

		// Validate required fields
		if (!parsed.question || typeof parsed.question !== 'string') {
			errors.push('question is required and must be a string');
		}

		if (!parsed.topic || typeof parsed.topic !== 'string') {
			errors.push('topic is required and must be a string');
		}

		if (typeof parsed.followUp !== 'boolean') {
			errors.push('followUp is required and must be a boolean');
		}

		if (!parsed.reasoning || typeof parsed.reasoning !== 'string') {
			errors.push('reasoning is required and must be a string');
		}

		if (errors.length > 0) {
			return { isValid: false, errors };
		}

		return {
			isValid: true,
			data: {
				question: parsed.question,
				topic: parsed.topic,
				followUp: parsed.followUp,
				reasoning: parsed.reasoning
			},
			errors: []
		};
	} catch (error) {
		errors.push(
			`Failed to parse JSON: ${error instanceof Error ? error.message : 'Unknown error'}`
		);
		return { isValid: false, errors };
	}
}

/**
 * Check if a string is a valid ISO 8601 date
 */
function isValidISO8601(dateString: string): boolean {
	try {
		const date = new Date(dateString);
		return !isNaN(date.getTime()) && dateString === date.toISOString();
	} catch {
		return false;
	}
}

/**
 * Sanitize and clean LLM response content
 */
export function sanitizeLLMResponse(content: string): string {
	// Remove any markdown code blocks that might wrap JSON
	content = content.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '');

	// Trim whitespace
	return content.trim();
}

/**
 * Extract JSON from LLM response that might be wrapped in text
 */
export function extractJSONFromResponse(content: string): { json?: string; errors: string[] } {
	const errors: string[] = [];

	// Try to find JSON in the response
	const jsonMatch = content.match(/\{[\s\S]*\}/);
	if (!jsonMatch) {
		errors.push('No JSON object found in response');
		return { errors };
	}

	try {
		// Validate that it's parseable JSON
		JSON.parse(jsonMatch[0]);
		return { json: jsonMatch[0], errors: [] };
	} catch (error) {
		errors.push(`Invalid JSON: ${error instanceof Error ? error.message : 'Unknown error'}`);
		return { errors };
	}
}
