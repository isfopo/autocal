/**
 * Prompt Templates for LLM Interactions
 *
 * These templates define the structure and content of prompts sent to LLMs
 * for schedule generation and conversational interactions.
 */

export interface ScheduleGenerationPrompt {
	userAnswers: Array<{
		question: string;
		answer: string;
		topicTags?: string[];
	}>;
	preferences?: Record<string, unknown>;
}

export interface ConversationPrompt {
	currentQuestion: string;
	previousAnswers: Array<{
		question: string;
		answer: string;
		topicTags?: string[];
	}>;
	context?: string;
}

/**
 * System prompt for schedule generation
 */
export const SCHEDULE_GENERATION_SYSTEM_PROMPT = `You are an expert AI assistant specializing in creating personalized schedules and time management solutions.

Your task is to generate a comprehensive, realistic schedule based on a user's responses to interview questions about their lifestyle, work, and personal commitments.

Guidelines:
- Create schedules that are sustainable and balanced
- Consider work-life balance, rest, and personal time
- Account for realistic time estimates for activities
- Include buffer time between activities
- Respect existing commitments and preferences
- Suggest flexible time blocks where appropriate
- Focus on productivity while preventing burnout

Output Format:
Return a JSON object with the following structure:
{
  "events": [
    {
      "title": "Meeting with team",
      "startTime": "2024-01-15T09:00:00Z",
      "endTime": "2024-01-15T10:00:00Z",
      "description": "Weekly team sync meeting",
      "category": "work"
    }
  ],
  "metadata": {
    "totalHours": 168,
    "workHours": 40,
    "personalHours": 56,
    "sleepHours": 56,
    "flexibleHours": 16
  }
}

Ensure all times are in ISO 8601 format and the schedule covers a typical week.`;

/**
 * Generate prompt for schedule creation
 */
export function createScheduleGenerationPrompt(data: ScheduleGenerationPrompt): string {
	const answersText = data.userAnswers
		.map(
			(qa, index) =>
				`${index + 1}. Q: ${qa.question}\n   A: ${qa.answer}${qa.topicTags ? `\n   Tags: ${qa.topicTags.join(', ')}` : ''}`
		)
		.join('\n\n');

	const preferencesText = data.preferences
		? `\n\nAdditional Preferences:\n${JSON.stringify(data.preferences, null, 2)}`
		: '';

	return `${SCHEDULE_GENERATION_SYSTEM_PROMPT}

User Interview Responses:
${answersText}${preferencesText}

Based on these responses, create a balanced weekly schedule that accommodates the user's lifestyle, work requirements, and personal needs.`;
}

/**
 * System prompt for conversational question generation
 */
export const CONVERSATION_SYSTEM_PROMPT = `You are an expert interviewer conducting a comprehensive assessment to create a personalized schedule.

Your goal is to ask insightful questions that cover all aspects of a person's life to build a complete picture for schedule creation.

Focus areas to cover:
1. Work/School schedule and commitments
2. Daily routines and habits
3. Family and relationship responsibilities
4. Health and fitness activities
5. Hobbies and personal interests
6. Travel and commuting patterns
7. Sleep patterns and rest needs
8. Energy levels and productivity patterns
9. Flexible time preferences
10. Existing commitments and constraints

Guidelines:
- Ask one question at a time
- Make questions specific and actionable
- Build on previous answers
- Cover different life domains systematically
- Be empathetic and non-judgmental
- Ask follow-up questions when answers are vague
- Ensure comprehensive coverage before concluding

When you have enough information (typically 15-25 questions covering all major life areas), suggest concluding the interview.

Output Format:
Return a JSON object with:
{
  "question": "What is your typical work schedule?",
  "topic": "work",
  "followUp": true/false,
  "reasoning": "Need to understand work commitments first"
}`;

/**
 * Generate prompt for next conversation question
 */
export function createConversationPrompt(data: ConversationPrompt): string {
	const previousAnswersText =
		data.previousAnswers.length > 0
			? data.previousAnswers
					.map(
						(qa, index) =>
							`${index + 1}. Q: ${qa.question}\n   A: ${qa.answer}${qa.topicTags ? `\n   Tags: ${qa.topicTags.join(', ')}` : ''}`
					)
					.join('\n\n')
			: 'No previous answers yet.';

	const contextText = data.context ? `\n\nContext: ${data.context}` : '';

	return `${CONVERSATION_SYSTEM_PROMPT}

Current Question to Answer: ${data.currentQuestion}

Previous Answers:
${previousAnswersText}${contextText}

Based on the conversation so far, generate the next most appropriate question to gather comprehensive information for schedule creation.`;
}

/**
 * System prompt for validating and refining schedule output
 */
export const SCHEDULE_VALIDATION_SYSTEM_PROMPT = `You are an expert schedule validator. Review the generated schedule for:

1. Time conflicts and overlaps
2. Realistic time estimates
3. Work-life balance
4. Adequate rest and breaks
5. Logical flow and transitions
6. Missing essential activities
7. Over-scheduling or under-utilization

Output Format:
Return a JSON object with:
{
  "isValid": true/false,
  "issues": ["Issue 1", "Issue 2"],
  "suggestions": ["Suggestion 1", "Suggestion 2"],
  "refinedSchedule": { /* modified schedule if needed */ }
}`;

/**
 * Generate prompt for schedule validation
 */
export function createScheduleValidationPrompt(schedule: any, userAnswers: any[]): string {
	return `${SCHEDULE_VALIDATION_SYSTEM_PROMPT}

Original User Answers:
${JSON.stringify(userAnswers, null, 2)}

Generated Schedule:
${JSON.stringify(schedule, null, 2)}

Please validate this schedule and suggest improvements if needed.`;
}
