/**
 * Question Taxonomy for Schedule Generation Conversations
 *
 * Defines the categories of questions needed to gather comprehensive information
 * for creating personalized schedules. Each category has associated questions
 * and coverage thresholds to ensure adequate information gathering.
 */

export interface QuestionCategory {
	id: string;
	name: string;
	description: string;
	questions: Question[];
	minCoverage: number; // Minimum number of questions to ask from this category
	priority: 'high' | 'medium' | 'low'; // Priority for question selection
}

export interface Question {
	id: string;
	text: string;
	categoryId: string;
	followUpTriggers?: string[]; // Keywords that trigger follow-up questions
	validation?: (answer: string) => boolean; // Optional validation function
	expectedResponseType: 'text' | 'number' | 'boolean' | 'list' | 'time_range';
}

export const QUESTION_CATEGORIES: QuestionCategory[] = [
	{
		id: 'goals',
		name: 'Goals & Objectives',
		description: 'Understanding what the user wants to achieve',
		minCoverage: 2,
		priority: 'high',
		questions: [
			{
				id: 'primary_goal',
				text: 'What is your main goal or objective that you want to create a schedule for?',
				categoryId: 'goals',
				expectedResponseType: 'text'
			},
			{
				id: 'specific_outcomes',
				text: 'What specific outcomes or results are you hoping to achieve?',
				categoryId: 'goals',
				expectedResponseType: 'text'
			},
			{
				id: 'timeline',
				text: 'When do you want to achieve these goals? (e.g., this month, this quarter, this year)',
				categoryId: 'goals',
				expectedResponseType: 'text'
			},
			{
				id: 'motivation',
				text: 'Why is this goal important to you right now?',
				categoryId: 'goals',
				expectedResponseType: 'text'
			}
		]
	},
	{
		id: 'constraints',
		name: 'Time Constraints',
		description: 'Understanding time limitations and availability',
		minCoverage: 3,
		priority: 'high',
		questions: [
			{
				id: 'daily_time',
				text: 'How much time per day can you realistically dedicate to this goal?',
				categoryId: 'constraints',
				expectedResponseType: 'text',
				validation: (answer: string) => {
					// Check for time expressions like "1 hour", "30 minutes", "2 hours", etc.
					return /\d+\s*(hour|minute|hr|min)/i.test(answer) || /\d+/.test(answer);
				}
			},
			{
				id: 'weekly_time',
				text: 'How many days per week do you want to work on this?',
				categoryId: 'constraints',
				expectedResponseType: 'number'
			},
			{
				id: 'existing_commitments',
				text: 'What are your existing commitments? (work, family, other activities)',
				categoryId: 'constraints',
				expectedResponseType: 'list'
			},
			{
				id: 'busy_periods',
				text: 'When are you typically busiest during the day or week?',
				categoryId: 'constraints',
				expectedResponseType: 'text'
			},
			{
				id: 'flexibility',
				text: 'How flexible is your schedule? Can you adjust times if needed?',
				categoryId: 'constraints',
				expectedResponseType: 'text'
			}
		]
	},
	{
		id: 'preferences',
		name: 'Preferences & Patterns',
		description: 'Understanding preferred times and activity styles',
		minCoverage: 2,
		priority: 'medium',
		questions: [
			{
				id: 'preferred_times',
				text: 'What times of day do you prefer for this activity? (morning, afternoon, evening)',
				categoryId: 'preferences',
				expectedResponseType: 'text'
			},
			{
				id: 'energy_patterns',
				text: 'When during the day are you most energetic or focused?',
				categoryId: 'preferences',
				expectedResponseType: 'text'
			},
			{
				id: 'activity_style',
				text: 'Do you prefer structured routines or more flexible approaches?',
				categoryId: 'preferences',
				expectedResponseType: 'text'
			},
			{
				id: 'reminders',
				text: 'How do you prefer to be reminded? (notifications, calendar, etc.)',
				categoryId: 'preferences',
				expectedResponseType: 'text'
			}
		]
	},
	{
		id: 'habits',
		name: 'Current Habits & Routines',
		description: 'Understanding existing behaviors and patterns',
		minCoverage: 1,
		priority: 'medium',
		questions: [
			{
				id: 'current_routines',
				text: 'What routines or habits do you already have that relate to this goal?',
				categoryId: 'habits',
				expectedResponseType: 'list'
			},
			{
				id: 'successful_activities',
				text: 'What activities have you successfully maintained in the past?',
				categoryId: 'habits',
				expectedResponseType: 'list'
			},
			{
				id: 'challenges',
				text: 'What challenges have you faced with similar goals before?',
				categoryId: 'habits',
				expectedResponseType: 'text'
			}
		]
	},
	{
		id: 'priorities',
		name: 'Priorities & Trade-offs',
		description: 'Understanding what matters most and willingness to make changes',
		minCoverage: 1,
		priority: 'low',
		questions: [
			{
				id: 'trade_offs',
				text: 'What are you willing to give up or change to make time for this goal?',
				categoryId: 'priorities',
				expectedResponseType: 'text'
			},
			{
				id: 'support_system',
				text: 'Who can support you in achieving this goal?',
				categoryId: 'priorities',
				expectedResponseType: 'text'
			},
			{
				id: 'accountability',
				text: 'How will you track your progress and stay accountable?',
				categoryId: 'priorities',
				expectedResponseType: 'text'
			}
		]
	}
];

export interface ConversationCoverage {
	categoryId: string;
	questionsAsked: number;
	questionsAnswered: number;
	coveragePercentage: number;
	isComplete: boolean;
}

export function calculateCoverage(
	answeredQuestions: Set<string>,
	category: QuestionCategory
): ConversationCoverage {
	const categoryQuestions = category.questions.map((q) => q.id);
	const answeredInCategory = categoryQuestions.filter((id) => answeredQuestions.has(id)).length;

	return {
		categoryId: category.id,
		questionsAsked: answeredInCategory,
		questionsAnswered: answeredInCategory,
		coveragePercentage: (answeredInCategory / category.minCoverage) * 100,
		isComplete: answeredInCategory >= category.minCoverage
	};
}

export function isConversationComplete(coverages: ConversationCoverage[]): boolean {
	return coverages.every((coverage) => coverage.isComplete);
}

export function getNextQuestionCategory(
	coverages: ConversationCoverage[]
): QuestionCategory | null {
	// Prioritize incomplete high-priority categories
	const incompleteHigh = coverages.filter(
		(c) =>
			!c.isComplete &&
			QUESTION_CATEGORIES.find((cat) => cat.id === c.categoryId)?.priority === 'high'
	);

	if (incompleteHigh.length > 0) {
		const categoryId = incompleteHigh[0].categoryId;
		return QUESTION_CATEGORIES.find((cat) => cat.id === categoryId) || null;
	}

	// Then medium priority
	const incompleteMedium = coverages.filter(
		(c) =>
			!c.isComplete &&
			QUESTION_CATEGORIES.find((cat) => cat.id === c.categoryId)?.priority === 'medium'
	);

	if (incompleteMedium.length > 0) {
		const categoryId = incompleteMedium[0].categoryId;
		return QUESTION_CATEGORIES.find((cat) => cat.id === categoryId) || null;
	}

	// Finally low priority
	const incompleteLow = coverages.filter(
		(c) =>
			!c.isComplete &&
			QUESTION_CATEGORIES.find((cat) => cat.id === c.categoryId)?.priority === 'low'
	);

	if (incompleteLow.length > 0) {
		const categoryId = incompleteLow[0].categoryId;
		return QUESTION_CATEGORIES.find((cat) => cat.id === categoryId) || null;
	}

	return null; // All categories complete
}
