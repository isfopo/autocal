/**
 * Token usage tracking and cost monitoring utilities
 */

export interface TokenUsage {
	promptTokens: number;
	completionTokens: number;
	totalTokens: number;
}

export interface CostBreakdown {
	promptCost: number;
	completionCost: number;
	totalCost: number;
	currency: string;
}

export interface ModelPricing {
	promptPricePerToken: number; // in USD
	completionPricePerToken: number; // in USD
	currency: string;
}

// Pricing data (as of 2024, subject to change)
const MODEL_PRICING: Record<string, ModelPricing> = {
	// OpenAI GPT-4
	'gpt-4': {
		promptPricePerToken: 0.00003, // $0.03 per 1K tokens
		completionPricePerToken: 0.00006, // $0.06 per 1K tokens
		currency: 'USD'
	},
	'gpt-4-turbo': {
		promptPricePerToken: 0.00001, // $0.01 per 1K tokens
		completionPricePerToken: 0.00003, // $0.03 per 1K tokens
		currency: 'USD'
	},
	'gpt-4o': {
		promptPricePerToken: 0.000005, // $0.005 per 1K tokens
		completionPricePerToken: 0.000015, // $0.015 per 1K tokens
		currency: 'USD'
	},
	// OpenAI GPT-3.5
	'gpt-3.5-turbo': {
		promptPricePerToken: 0.0000015, // $0.0015 per 1K tokens
		completionPricePerToken: 0.000002, // $0.002 per 1K tokens
		currency: 'USD'
	},
	// Default fallback
	default: {
		promptPricePerToken: 0.00001,
		completionPricePerToken: 0.00002,
		currency: 'USD'
	}
};

/**
 * Calculate cost for token usage
 */
export function calculateCost(usage: TokenUsage, model: string): CostBreakdown {
	const pricing = MODEL_PRICING[model] || MODEL_PRICING['default'];

	// Convert to cost per token (pricing is per 1000 tokens)
	const promptCostPerToken = pricing.promptPricePerToken / 1000;
	const completionCostPerToken = pricing.completionPricePerToken / 1000;

	const promptCost = usage.promptTokens * promptCostPerToken;
	const completionCost = usage.completionTokens * completionCostPerToken;
	const totalCost = promptCost + completionCost;

	return {
		promptCost,
		completionCost,
		totalCost,
		currency: pricing.currency
	};
}

/**
 * Format cost for display
 */
export function formatCost(cost: CostBreakdown): string {
	const formatter = new Intl.NumberFormat('en-US', {
		style: 'currency',
		currency: cost.currency,
		minimumFractionDigits: 4,
		maximumFractionDigits: 4
	});

	return formatter.format(cost.totalCost);
}

/**
 * Aggregate token usage across multiple requests
 */
export function aggregateUsage(usages: TokenUsage[]): TokenUsage {
	return usages.reduce(
		(total, usage) => ({
			promptTokens: total.promptTokens + usage.promptTokens,
			completionTokens: total.completionTokens + usage.completionTokens,
			totalTokens: total.totalTokens + usage.totalTokens
		}),
		{ promptTokens: 0, completionTokens: 0, totalTokens: 0 }
	);
}

/**
 * Calculate usage statistics
 */
export interface UsageStats {
	totalRequests: number;
	totalTokens: TokenUsage;
	averageTokensPerRequest: TokenUsage;
	totalCost: CostBreakdown;
	averageCostPerRequest: number;
}

export function calculateUsageStats(usages: TokenUsage[], model: string): UsageStats {
	const totalTokens = aggregateUsage(usages);
	const totalCost = calculateCost(totalTokens, model);
	const totalRequests = usages.length;

	const averageTokensPerRequest = {
		promptTokens: Math.round(totalTokens.promptTokens / totalRequests),
		completionTokens: Math.round(totalTokens.completionTokens / totalRequests),
		totalTokens: Math.round(totalTokens.totalTokens / totalRequests)
	};

	const averageCostPerRequest = totalCost.totalCost / totalRequests;

	return {
		totalRequests,
		totalTokens,
		averageTokensPerRequest,
		totalCost,
		averageCostPerRequest
	};
}

/**
 * Token usage tracker for monitoring usage over time
 */
export class TokenUsageTracker {
	private usages: Array<{
		timestamp: Date;
		model: string;
		usage: TokenUsage;
		cost: CostBreakdown;
	}> = [];

	/**
	 * Record a usage event
	 */
	recordUsage(model: string, usage: TokenUsage): void {
		const cost = calculateCost(usage, model);
		this.usages.push({
			timestamp: new Date(),
			model,
			usage,
			cost
		});
	}

	/**
	 * Get usage statistics for a time period
	 */
	getStats(hours: number = 24): UsageStats {
		const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
		const recentUsages = this.usages
			.filter((record) => record.timestamp >= cutoff)
			.map((record) => record.usage);

		// Use the most common model in the period
		const modelCounts = this.usages
			.filter((record) => record.timestamp >= cutoff)
			.reduce(
				(counts, record) => {
					counts[record.model] = (counts[record.model] || 0) + 1;
					return counts;
				},
				{} as Record<string, number>
			);

		const mostUsedModel =
			Object.entries(modelCounts).sort(([, a], [, b]) => b - a)[0]?.[0] || 'default';

		return calculateUsageStats(recentUsages, mostUsedModel);
	}

	/**
	 * Get total cost for a time period
	 */
	getTotalCost(hours: number = 24): CostBreakdown {
		const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
		const recentRecords = this.usages.filter((record) => record.timestamp >= cutoff);

		const totalUsage = aggregateUsage(recentRecords.map((r) => r.usage));
		const model = recentRecords[0]?.model || 'default';

		return calculateCost(totalUsage, model);
	}

	/**
	 * Clear old records (older than specified hours)
	 */
	cleanup(hours: number = 24 * 7): void {
		// Default: keep 7 days
		const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
		this.usages = this.usages.filter((record) => record.timestamp >= cutoff);
	}

	/**
	 * Export usage data for analysis
	 */
	exportData(): Array<{
		timestamp: string;
		model: string;
		promptTokens: number;
		completionTokens: number;
		totalTokens: number;
		cost: number;
		currency: string;
	}> {
		return this.usages.map((record) => ({
			timestamp: record.timestamp.toISOString(),
			model: record.model,
			promptTokens: record.usage.promptTokens,
			completionTokens: record.usage.completionTokens,
			totalTokens: record.usage.totalTokens,
			cost: record.cost.totalCost,
			currency: record.cost.currency
		}));
	}
}

/**
 * Global token usage tracker instance
 */
export const globalTokenTracker = new TokenUsageTracker();
