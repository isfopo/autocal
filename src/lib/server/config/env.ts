export type AppEnvironment = 'local' | 'staging' | 'production';

export type DatabaseConfig = {
	url: string;
};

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

export type AppConfig = {
	environment: AppEnvironment;
	database: DatabaseConfig;
	jwt: JwtConfig;
	cookies: CookieConfig;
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

	if (options.fallback !== undefined) {
		return options.fallback;
	}

	if (options.required) {
		throw new Error(
			`${toEnvKey(baseKey, environment)} must be defined for the ${environment} environment`
		);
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
export const loadAppConfig = (env: NodeJS.ProcessEnv = process.env): AppConfig => {
	const environment = isValidEnvironment(env.APP_ENV) ? env.APP_ENV : 'local';

	const databaseUrl = readEnvValue(env, 'DATABASE_URL', environment, { required: true });
	const accessSecret = readEnvValue(env, 'JWT_ACCESS_SECRET', environment, { required: true });
	const refreshSecret = readEnvValue(env, 'JWT_REFRESH_SECRET', environment, { required: true });

	const accessTtl = readNumber(env.JWT_ACCESS_TTL_SECONDS, 60 * 15);
	const refreshTtl = readNumber(env.JWT_REFRESH_TTL_SECONDS, 60 * 60 * 24 * 7);

	const refreshTokenName = readEnvValue(env, 'REFRESH_TOKEN_COOKIE_NAME', environment, {
		fallback: 'autocal_refresh'
	});

	const issuer = env.JWT_ISSUER ?? 'autocal';
	const secureCookies = environment !== 'local';
	const sameSite: CookieConfig['sameSite'] = secureCookies ? 'none' : 'lax';

	return {
		environment,
		database: {
			url: databaseUrl
		},
		jwt: {
			accessSecret,
			refreshSecret,
			accessTokenTtlSeconds: accessTtl,
			refreshTokenTtlSeconds: refreshTtl,
			issuer
		},
		cookies: {
			refreshTokenName: refreshTokenName ?? 'autocal_refresh',
			secure: secureCookies,
			sameSite,
			path: '/'
		}
	};
};
