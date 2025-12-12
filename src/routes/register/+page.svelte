<script lang="ts">
	import { goto } from '$app/navigation';
	import { isAuthenticated } from '$lib/stores/auth';
	import { authActions } from '$lib/stores/auth';

	let email = $state('');
	let password = $state('');
	let confirmPassword = $state('');
	let loading = $state(false);
	let error = $state('');

	// Redirect if already authenticated
	$effect(() => {
		if ($isAuthenticated) {
			goto('/');
		}
	});

	async function handleSubmit(e: Event) {
		e.preventDefault();

		if (password !== confirmPassword) {
			error = 'Passwords do not match';
			return;
		}

		if (password.length < 8) {
			error = 'Password must be at least 8 characters long';
			return;
		}

		loading = true;
		error = '';

		try {
			await authActions.register(email, password);
			// After successful registration, redirect to login
			goto('/login?message=Registration successful! Please log in.');
		} catch (err) {
			error = err instanceof Error ? err.message : 'Registration failed';
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head>
	<title>Register - Autocal</title>
</svelte:head>

<section class="w-full py-12 md:py-24 lg:py-32">
	<div class="flex flex-col items-center justify-center space-y-6 px-4 md:px-6">
		<div class="card bg-surface-variant rounded-container w-full max-w-md p-6 shadow-lg">
			<h2 class="text-surface-900 mb-6 text-center text-2xl font-bold">Create Account</h2>

			{#if error}
				<div class="alert bg-error-500 mb-4 rounded-md p-3 text-white">
					{error}
				</div>
			{/if}

			<form onsubmit={handleSubmit} class="space-y-4">
				<div>
					<label for="email" class="text-surface-700 mb-1 block text-sm font-medium"> Email </label>
					<input
						id="email"
						type="email"
						bind:value={email}
						required
						disabled={loading}
						class="border-surface-300 focus:ring-primary-500 w-full rounded-md border px-3 py-2 focus:border-transparent focus:ring-2 focus:outline-none disabled:opacity-50"
						placeholder="your@email.com"
					/>
				</div>

				<div>
					<label for="password" class="text-surface-700 mb-1 block text-sm font-medium">
						Password
					</label>
					<input
						id="password"
						type="password"
						bind:value={password}
						required
						disabled={loading}
						minlength="8"
						class="border-surface-300 focus:ring-primary-500 w-full rounded-md border px-3 py-2 focus:border-transparent focus:ring-2 focus:outline-none disabled:opacity-50"
						placeholder="At least 8 characters"
					/>
				</div>

				<div>
					<label for="confirmPassword" class="text-surface-700 mb-1 block text-sm font-medium">
						Confirm Password
					</label>
					<input
						id="confirmPassword"
						type="password"
						bind:value={confirmPassword}
						required
						disabled={loading}
						class="border-surface-300 focus:ring-primary-500 w-full rounded-md border px-3 py-2 focus:border-transparent focus:ring-2 focus:outline-none disabled:opacity-50"
						placeholder="Confirm your password"
					/>
				</div>

				<button
					type="submit"
					disabled={loading}
					class="bg-primary-600 hover:bg-primary-700 disabled:bg-primary-400 w-full rounded-md px-4 py-2 font-medium text-white transition-colors disabled:cursor-not-allowed"
				>
					{#if loading}
						Creating account...
					{:else}
						Create Account
					{/if}
				</button>
			</form>

			<div class="mt-6 text-center">
				<p class="text-surface-600">
					Already have an account?
					<a href="/login" class="text-primary-600 hover:text-primary-700 font-medium">
						Log in here
					</a>
				</p>
			</div>
		</div>
	</div>
</section>
