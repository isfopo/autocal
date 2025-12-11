import { writable } from 'svelte/store';

/**
 * Holds the current JWT access token.  Components subscribe to this for auth state.
 */
export const accessToken = writable<string | null>(null);
