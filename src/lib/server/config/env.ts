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
	provider: 'openai' | 'gemini';
	openai?: {
		apiKey: string;
		model: string;
	};
	gemini?: {
		apiKey: string;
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
	env: NodeJS.ProcessEnv,
	baseKey: string,
	environment: AppEnvironment,
	options: { required: true; fallback?: string }
): string;
function readEnvValue(
	env: NodeJS.ProcessEnv,
	baseKey: string,
	environment: AppEnvironment,
	options?: { required?: boolean; fallback?: string }
): string | undefined;
function readEnvValue(
	env: NodeJS.ProcessEnv,
	baseKey: string,
	environment: AppEnvironment,
	options: { required?: boolean; fallback?: string } = {}
): string | undefined {
	const candidate = env[toEnvKey(baseKey, environment)] ?? env[baseKey];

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

// Load strongly typed application configuration derived from environment variables.
// Type for Cloudflare Workers platform
interface CloudflarePlatform {
	env: Record<string, string>;
}

export const loadAppConfig = (
	env: NodeJS.ProcessEnv | CloudflarePlatform['env'] = process.env
): AppConfig => {
	// Handle Cloudflare Workers environment
	const actualEnv = 'env' in env ? env.env : env;
	const environment = isValidEnvironment(actualEnv.APP_ENV) ? actualEnv.APP_ENV : 'local';

	// Database configuration - D1 is used in all environments
	const accessSecret = readEnvValue(actualEnv, 'JWT_ACCESS_SECRET', environment, {
		required: environment !== 'local',
		fallback: 'local-access-secret'
	})!;
	const refreshSecret = readEnvValue(actualEnv, 'JWT_REFRESH_SECRET', environment, {
		required: environment !== 'local',
		fallback: 'local-refresh-secret'
	})!;
	const refreshTokenCookieName = readEnvValue(actualEnv, 'REFRESH_TOKEN_COOKIE_NAME', environment, {
		required: environment !== 'local',
		fallback: 'autocal_refresh'
	})!;

	const accessTtl = readNumber(actualEnv.JWT_ACCESS_TTL_SECONDS, 900); // 15 minutes
	const refreshTtl = readNumber(actualEnv.JWT_REFRESH_TTL_SECONDS, 604800); // 7 days

	const issuer = actualEnv.JWT_ISSUER ?? 'autocal';
	const secureCookies = environment !== 'local';
	const sameSite: CookieConfig['sameSite'] = secureCookies ? 'none' : 'lax';

	// LLM Configuration
	const llmProvider = readEnvValue(actualEnv, 'LLM_PROVIDER', environment, {
		fallback: 'openai'
	}) as 'openai' | 'gemini';

	const temperature = readNumber(actualEnv.LLM_TEMPERATURE, 0.7);
	const maxTokens = readNumber(actualEnv.LLM_MAX_TOKENS, 1000);

	const llmConfig: LLMConfig = {
		provider: llmProvider,
		temperature,
		maxTokens
	};

	// Provider-specific configuration
	if (llmProvider === 'openai') {
		const openaiApiKey = readEnvValue(actualEnv, 'OPENAI_API_KEY', environment, {
			required: environment !== 'local',
			fallback: 'local-openai-key'
		})!;
		const openaiModel = readEnvValue(actualEnv, 'OPENAI_MODEL', environment, {
			fallback: 'gpt-4'
		})!;
		llmConfig.openai = {
			apiKey: openaiApiKey,
			model: openaiModel
		};
	} else if (llmProvider === 'gemini') {
		const geminiApiKey = readEnvValue(actualEnv, 'GEMINI_API_KEY', environment, {
			required: environment !== 'local',
			fallback: 'local-gemini-key'
		})!;
		const geminiModel = readEnvValue(actualEnv, 'GEMINI_MODEL', environment, {
			fallback: 'gemini-pro'
		})!;
		llmConfig.gemini = {
			apiKey: geminiApiKey,
			model: geminiModel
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
