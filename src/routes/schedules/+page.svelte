<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { isAuthenticated, authStore } from '$lib/stores/auth';

	let schedules = $state([] as any[]);
	let loading = $state(true);
	let error = $state('');
	let getAuthHeaders: () => Record<string, string>;

	// Subscribe to auth store
	authStore.subscribe((state) => {
		getAuthHeaders = state.getAuthHeaders;
	});

	// Redirect to login if not authenticated
	$effect(() => {
		if (!$isAuthenticated) {
			goto('/login');
		}
	});

	onMount(async () => {
		if (!$isAuthenticated) return;

		try {
			const response = await fetch('/api/admin/schedules', {
				headers: getAuthHeaders()
			});
			if (response.ok) {
				schedules = await response.json();
			} else {
				error = 'Failed to load schedules';
			}
		} catch (err) {
			error = 'Failed to load schedules';
		} finally {
			loading = false;
		}
	});
</script>

<svelte:head>
	<title>My Schedules - Autocal</title>
</svelte:head>

<section class="w-full py-8">
	<div class="flex flex-col items-center space-y-6 px-4 md:px-6">
		<div class="card bg-surface-variant rounded-container w-full max-w-4xl p-6 shadow-lg">
			<h2 class="text-surface-900 mb-6 text-2xl font-bold">My Schedules</h2>

			{#if loading}
				<div class="py-8 text-center">
					<p class="text-surface-600">Loading schedules...</p>
				</div>
			{:else if error}
				<div class="alert bg-error-500 rounded-md p-4 text-white">
					{error}
				</div>
			{:else if schedules.length === 0}
				<div class="py-8 text-center">
					<p class="text-surface-600 mb-4">You don't have any schedules yet.</p>
					<p class="text-surface-500 text-sm">
						Coming soon: Create your first schedule through conversation with our AI assistant!
					</p>
				</div>
			{:else}
				<div class="space-y-4">
					{#each schedules as schedule (schedule.id)}
						<div
							class="border-surface-300 hover:bg-surface-50 rounded-md border p-4 transition-colors"
						>
							<div class="flex items-start justify-between">
								<div>
									<h3 class="text-surface-900 font-semibold">
										{schedule.title || 'Untitled Schedule'}
									</h3>
									<p class="text-surface-600 mt-1 text-sm">
										Status: <span class="capitalize">{schedule.status}</span>
									</p>
									<p class="text-surface-500 mt-1 text-xs">
										Created: {new Date(schedule.createdAt).toLocaleDateString()}
									</p>
								</div>
								<div class="flex space-x-2">
									<button
										class="bg-primary-600 hover:bg-primary-700 rounded px-3 py-1 text-sm text-white transition-colors"
										disabled
									>
										View
									</button>
									<button
										class="bg-surface-900 hover:bg-surface-800 rounded px-3 py-1 text-sm text-white transition-colors"
										disabled
									>
										Edit
									</button>
								</div>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</div>
</section>
