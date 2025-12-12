import { writable, derived } from 'svelte/store';
import { browser } from '$app/environment';

/**
 * Holds the current JWT access token.  Components subscribe to this for auth state.
 */
export const accessToken = writable<string | null>(null);

/**
 * User information derived from the access token
 */
export const user = derived(accessToken, ($accessToken) => {
	if (!$accessToken) return null;

	try {
		// Decode JWT payload (without verification - for UI purposes only)
		const payload = JSON.parse(atob($accessToken.split('.')[1]));
		return {
			id: payload.sub,
			email: payload.email || payload.sub
		};
	} catch {
		return null;
	}
});

/**
 * Whether the user is authenticated
 */
export const isAuthenticated = derived(accessToken, ($accessToken) => !!$accessToken);

/**
 * Get authentication headers for API requests
 */
export function getAuthHeaders(): Record<string, string> {
	const token = localStorage.getItem('accessToken');
	if (!token) {
		return {};
	}
	return {
		Authorization: `Bearer ${token}`
	};
}

/**
 * Authentication actions
 */
export const authActions = {
	async login(email: string, password: string) {
		const response = await fetch('/api/auth/login', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ email, password })
		});

		if (!response.ok) {
			const error = await response.json();
			throw new Error(error.error || 'Login failed');
		}

		const { accessToken: token } = await response.json();
		accessToken.set(token);

		// Store refresh token from cookie (handled by API)
		return token;
	},

	async register(email: string, password: string) {
		const response = await fetch('/api/auth/register', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ email, password })
		});

		if (!response.ok) {
			const error = await response.json();
			throw new Error(error.error || 'Registration failed');
		}
		const { accessToken: token } = await response.json();
		accessToken.set(token);

		// Store refresh token from cookie (handled by API)
		return token;
	},

	async logout() {
		try {
			await fetch('/api/auth/logout', {
				method: 'POST',
				headers: getAuthHeaders()
			});
		} catch (error) {
			console.warn('Logout API call failed:', error);
		}

		accessToken.set(null);
	},

	async refreshToken() {
		try {
			const response = await fetch('/api/auth/refresh', {
				method: 'POST',
				headers: getAuthHeaders()
			});

			if (!response.ok) {
				throw new Error('Token refresh failed');
			}

			const { accessToken: token } = await response.json();
			accessToken.set(token);
			return token;
		} catch (error) {
			// If refresh fails, logout
			accessToken.set(null);
			throw error;
		}
	}
};

// Auto-refresh token when it expires
function setupTokenRefresh() {
	if (!browser) return;

	let refreshTimer: number | null = null;

	function scheduleRefresh(token: string) {
		try {
			// Decode token to get expiration time
			const payload = JSON.parse(atob(token.split('.')[1]));
			const expiresAt = payload.exp * 1000; // Convert to milliseconds
			const now = Date.now();
			const timeUntilExpiry = expiresAt - now;

			// Refresh 5 minutes before expiry
			const refreshTime = Math.max(timeUntilExpiry - 5 * 60 * 1000, 0);

			if (refreshTimer) clearTimeout(refreshTimer);
			refreshTimer = window.setTimeout(async () => {
				try {
					await authActions.refreshToken();
				} catch (error) {
					console.warn('Token refresh failed:', error);
					// Token refresh failed, user will need to log in again
				}
			}, refreshTime);
		} catch (error) {
			console.warn('Failed to schedule token refresh:', error);
		}
	}

	// Subscribe to token changes
	accessToken.subscribe((token) => {
		if (token) {
			localStorage.setItem('accessToken', token);
			scheduleRefresh(token);
		} else {
			localStorage.removeItem('accessToken');
			if (refreshTimer) {
				clearTimeout(refreshTimer);
				refreshTimer = null;
			}
		}
	});
}

// Combined auth store for convenience
export const authStore = derived(
	[accessToken, user, isAuthenticated],
	([$accessToken, $user, $isAuthenticated]) => ({
		accessToken: $accessToken,
		user: $user,
		isAuthenticated: $isAuthenticated,
		getAuthHeaders
	})
);

// Initialize auth state from localStorage on client
if (browser) {
	const storedToken = localStorage.getItem('accessToken');
	if (storedToken) {
		accessToken.set(storedToken);
	}

	setupTokenRefresh();
}
