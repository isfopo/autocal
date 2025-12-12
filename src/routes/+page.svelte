<script lang="ts">
	import { isAuthenticated } from '$lib/stores/auth';
</script>

<svelte:head>
	<title>Autocal</title>
	<meta name="description" content="AI-powered calendar management" />
</svelte:head>

<section class="w-full py-12 md:py-24 lg:py-32">
	<div class="flex flex-col items-center justify-center space-y-6 px-4 md:px-6">
		<!-- Auth Status Card -->
		<div class="card bg-surface-variant rounded-container w-full max-w-2xl p-6 shadow-lg">
			<h2 class="text-surface-900 text-2xl font-bold">Welcome to Autocal</h2>

			{#if $isAuthenticated}
				<div class="space-y-4">
					<p class="text-surface-600">
						You're logged in! This is where your schedule management dashboard will go.
					</p>
					<div class="bg-surface-100 rounded-md p-4">
						<h3 class="mb-2 font-semibold">Coming Soon:</h3>
						<ul class="text-surface-700 list-inside list-disc space-y-1">
							<li>Create and manage schedules</li>
							<li>AI-powered conversation for schedule planning</li>
							<li>Calendar integration and export</li>
							<li>Schedule analytics and insights</li>
						</ul>
					</div>
				</div>
			{:else}
				<div class="space-y-4 text-center">
					<p class="text-surface-600 mb-4">
						AI-powered calendar management for busy professionals. Create schedules through natural
						conversation with our AI assistant.
					</p>
					<div class="bg-surface-100 rounded-md p-4">
						<h3 class="mb-2 font-semibold">Features:</h3>
						<ul class="text-surface-700 mx-auto max-w-md list-inside list-disc space-y-1 text-left">
							<li>Conversational schedule creation</li>
							<li>Smart conflict detection</li>
							<li>Calendar export (ICS)</li>
							<li>Schedule analytics</li>
						</ul>
					</div>
				</div>
			{/if}
		</div>
	</div>
</section>
