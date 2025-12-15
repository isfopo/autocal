import type { D1Database } from '@cloudflare/workers-types';
import type { LLMProviderType } from '../llm';

// Cloudflare Workers AI binding interface
export interface CloudflareAIBinding {
	run<T>(
		model: string,
		options: {
			prompt: string;
			temperature?: number;
			max_tokens?: number;
			stream?: boolean;
		}
	): Promise<T> | AsyncIterable<T>;
}

export type Bindings = {
	d1Db: D1Database;
	ASSETS: unknown;
	AI?: CloudflareAIBinding;
	APP_ENV: string;
	LLM_PROVIDER: string;
	LLM_TEMPERATURE: string;
	LLM_MAX_TOKENS: string;
	JWT_ACCESS_SECRET: string;
	JWT_REFRESH_SECRET: string;
	JWT_ACCESS_TTL_SECONDS: string;
	JWT_REFRESH_TTL_SECONDS: string;
	JWT_ISSUER: string;
	GEMINI_API_KEY: string;
};

export type AppEnvironment = 'local' | 'staging' | 'production';

export type JwtConfig = {
	accessSecret: string;
	refreshSecret: string;
	accessTokenTtlSeconds: number;
	refreshTokenTtlSeconds: number;
	issuer: string;
};

export type CookieConfig = {
	refreshTokenName: string;
	secure: boolean;
	sameSite: 'lax' | 'strict' | 'none';
	path: string;
};

export type LLMConfig = {
	provider: LLMProviderType;
	openai?: {
		apiKey: string;
		model: string;
	};
	gemini?: {
		apiKey: string;
		model: string;
	};
	cloudflare?: {
		model: string;
	};
	temperature: number;
	maxTokens: number;
};

export type AppConfig = {
	environment: AppEnvironment;
	jwt: JwtConfig;
	cookies: CookieConfig;
	llm: LLMConfig;
};

// Determine whether the provided APP_ENV token matches a supported environment.
const isValidEnvironment = (value: string | undefined): value is AppEnvironment => {
	return value === 'local' || value === 'staging' || value === 'production';
};

// Transform a base environment variable key into an environment-specific suffix.
const toEnvKey = (baseKey: string, environment: AppEnvironment) =>
	`${baseKey}_${environment.toUpperCase()}`;

// Fetch environment variables with environment-specific override and optional requirements.
function readEnvValue(
	env: Bindings,
	baseKey: string,
	environment: AppEnvironment,
	options: { required: true; fallback?: string }
): string;
function readEnvValue(
	env: Bindings,
	baseKey: string,
	environment: AppEnvironment,
	options?: { required?: boolean; fallback?: string }
): string | undefined;
function readEnvValue(
	env: Bindings,
	baseKey: string,
	environment: AppEnvironment,
	options: { required?: boolean; fallback?: string } = {}
): string | undefined {
	// To resolve the TypeScript diagnostic errors regarding indexing 'Bindings' type with a string,
	// we assert 'env' to a type that allows string indexing. In Cloudflare Workers, the `env` object
	// typically includes both explicitly defined bindings (like D1Database) and string-based environment variables.
	const envWithIndexSignature = env as Record<
		string,
		string | D1Database | CloudflareAIBinding | undefined
	>;

	const candidate =
		(envWithIndexSignature[toEnvKey(baseKey, environment)] as string | undefined) ??
		(envWithIndexSignature[baseKey] as string | undefined);

	if (candidate && candidate.length > 0) {
		return candidate;
	}

	if (options.required) {
		throw new Error(
			`${toEnvKey(baseKey, environment)} must be defined for the ${environment} environment`
		);
	}

	if (options.fallback !== undefined) {
		return options.fallback;
	}

	return undefined;
}

const readNumber = (value: string | undefined, fallback: number): number => {
	if (!value) {
		return fallback;
	}

	const parsed = Number.parseInt(value, 10);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const loadAppConfig = (env: Bindings): AppConfig => {
	// Handle Cloudflare Workers environment
	const environment = isValidEnvironment(env.APP_ENV) ? env.APP_ENV : 'local';

	// Database configuration - D1 is used in all environments
	const accessSecret = readEnvValue(env, 'JWT_ACCESS_SECRET', environment, {
		required: environment !== 'local',
		fallback: 'local-access-secret'
	})!;
	const refreshSecret = readEnvValue(env, 'JWT_REFRESH_SECRET', environment, {
		required: environment !== 'local',
		fallback: 'local-refresh-secret'
	})!;
	const refreshTokenCookieName = readEnvValue(env, 'REFRESH_TOKEN_COOKIE_NAME', environment, {
		required: environment !== 'local',
		fallback: 'autocal_refresh'
	})!;

	const accessTtl = readNumber(env.JWT_ACCESS_TTL_SECONDS, 900); // 15 minutes
	const refreshTtl = readNumber(env.JWT_REFRESH_TTL_SECONDS, 604800); // 7 days

	const issuer = env.JWT_ISSUER ?? 'autocal';
	const secureCookies = environment !== 'local';
	const sameSite: CookieConfig['sameSite'] = secureCookies ? 'none' : 'lax';

	// LLM Configuration
	const llmProvider = readEnvValue(env, 'LLM_PROVIDER', environment, {
		fallback: 'openai'
	}) as LLMProviderType;

	const temperature = readNumber(env.LLM_TEMPERATURE, 0.7);
	const maxTokens = readNumber(env.LLM_MAX_TOKENS, 1000);

	const llmConfig: LLMConfig = {
		provider: llmProvider,
		temperature,
		maxTokens
	};

	// Provider-specific configuration
	if (llmProvider === 'openai') {
		const openaiApiKey = readEnvValue(env, 'OPENAI_API_KEY', environment, {
			required: environment !== 'local',
			fallback: 'local-openai-key'
		})!;
		const openaiModel = readEnvValue(env, 'OPENAI_MODEL', environment, {
			fallback: 'gpt-4'
		})!;
		llmConfig.openai = {
			apiKey: openaiApiKey,
			model: openaiModel
		};
	} else if (llmProvider === 'gemini') {
		const geminiApiKey = readEnvValue(env, 'GEMINI_API_KEY', environment, {
			required: environment !== 'local',
			fallback: 'local-gemini-key'
		})!;
		const geminiModel = readEnvValue(env, 'GEMINI_MODEL', environment, {
			fallback: 'gemini-2.5-flash'
		})!;
		llmConfig.gemini = {
			apiKey: geminiApiKey,
			model: geminiModel
		};
	} else if (llmProvider === 'cloudflare-worker-ai') {
		const cloudflareModel = readEnvValue(env, 'CLOUDFLARE_MODEL', environment, {
			fallback: 'cloudflare-model'
		})!;
		llmConfig.cloudflare = {
			model: cloudflareModel
		};
	}

	return {
		environment,
		jwt: {
			accessSecret,
			refreshSecret,
			accessTokenTtlSeconds: accessTtl,
			refreshTokenTtlSeconds: refreshTtl,
			issuer
		},
		cookies: {
			refreshTokenName: refreshTokenCookieName,
			secure: secureCookies,
			sameSite,
			path: '/'
		},
		llm: llmConfig
	};
};
