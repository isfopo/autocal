<script lang="ts">
	import '../app.css';
	import { isAuthenticated, authActions } from '$lib/stores/auth';

	let { children } = $props();

	async function handleLogout() {
		await authActions.logout();
	}
</script>

<div class="flex flex-col items-center justify-center space-y-4 px-4 md:px-6">
	<header class="w-full max-w-4xl">
		<nav class="flex items-center justify-between py-4">
			<h1 class="text-surface-900 text-2xl font-bold">
				<a href="/" class="hover:text-primary-600 transition-colors">Autocal</a>
			</h1>

			<div class="flex items-center space-x-4">
				{#if $isAuthenticated}
					<a
						href="/chat"
						class="bg-primary-600 hover:bg-primary-700 inline-flex items-center gap-1 rounded-md px-3 py-1 text-sm text-white transition-colors"
					>
						<svg
							width="16"
							height="16"
							viewBox="0 0 24 24"
							fill="none"
							xmlns="http://www.w3.org/2000/svg"
						>
							<path
								d="M12 2C13.1 2 14 2.9 14 4C14 5.1 13.1 6 12 6C10.9 6 10 5.1 10 4C10 2.9 10.9 2 12 2ZM21 9V7L15 1H5C3.89 1 3 1.89 3 3V21C3 22.11 3.89 23 5 23H19C20.11 23 21 22.11 21 21V9M19 9H14V4L19 9Z"
								fill="currentColor"
							/>
						</svg>
						New Schedule
					</a>
					<a
						href="/schedules"
						class="bg-surface-600 hover:bg-surface-700 rounded-md px-3 py-1 text-sm text-white transition-colors"
					>
						My Schedules
					</a>
					<button
						onclick={handleLogout}
						class="bg-error-600 hover:bg-error-700 rounded-md px-4 py-2 text-white transition-colors"
					>
						Logout
					</button>
				{:else}
					<a
						href="/login"
						class="bg-primary-600 hover:bg-primary-700 rounded-md px-3 py-1 text-sm text-white transition-colors"
					>
						Login
					</a>
					<a
						href="/register"
						class="bg-surface-900 hover:bg-surface-800 rounded-md px-3 py-1 text-sm text-white transition-colors"
					>
						Register
					</a>
				{/if}
			</div>
		</nav>
	</header>

	<main>
		{@render children()}
	</main>
</div>
