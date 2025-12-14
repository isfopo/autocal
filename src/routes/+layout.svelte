<script lang="ts">
	import '../app.css';
	import { isAuthenticated, authActions } from '$lib/stores/auth';
    import { resolve } from '$app/paths';

    let { children } = $props();

	async function handleLogout() {
		await authActions.logout();
	}
</script>

<div class="flex flex-col items-center justify-center space-y-4 px-4 md:px-6">
	<header class="w-full max-w-4xl">
		<nav class="flex items-center justify-between py-4">
			<h1 class="text-surface-100 text-2xl font-bold">
				<a href={resolve('/')} class="hover:text-primary-200 transition-colors">Autocal</a>
			</h1>

			<div class="flex items-center space-x-4">
				{#if $isAuthenticated}
					<a
						href={resolve('/chat')}
						class="bg-surface-600 hover:bg-surface-700 rounded-md px-3 py-2 text-sm text-white transition-colors"
					>
						New Schedule
					</a>
					<a
						href={resolve('/schedules')}
						class="bg-surface-600 hover:bg-surface-700 rounded-md px-3 py-2 text-sm text-white transition-colors"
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
						href={resolve('/login')}
						class="bg-primary-600 hover:bg-primary-700 rounded-md px-3 py-1 text-sm text-white transition-colors"
					>
						Login
					</a>
					<a
						href={resolve('/register')}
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
