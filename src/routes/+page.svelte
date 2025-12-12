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
				<div class="space-y-6">
					<p class="text-surface-600">
						Ready to create your personalized schedule? Let's start a conversation with our AI
						assistant!
					</p>

					<div class="flex flex-col justify-center gap-4 sm:flex-row">
						<a
							href="/chat"
							class="bg-primary-600 hover:bg-primary-700 inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3 font-medium text-white transition-colors"
						>
							<svg
								width="20"
								height="20"
								viewBox="0 0 24 24"
								fill="none"
								xmlns="http://www.w3.org/2000/svg"
							>
								<path
									d="M12 2C13.1 2 14 2.9 14 4C14 5.1 13.1 6 12 6C10.9 6 10 5.1 10 4C10 2.9 10.9 2 12 2ZM21 9V7L15 1H5C3.89 1 3 1.89 3 3V21C3 22.11 3.89 23 5 23H19C20.11 23 21 22.11 21 21V9M19 9H14V4L19 9Z"
									fill="currentColor"
								/>
							</svg>
							Start Chat & Create Schedule
						</a>

						<a
							href="/schedules"
							class="bg-surface-600 hover:bg-surface-700 inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3 font-medium text-white transition-colors"
						>
							<svg
								width="20"
								height="20"
								viewBox="0 0 24 24"
								fill="none"
								xmlns="http://www.w3.org/2000/svg"
							>
								<path
									d="M19 3H18V1H16V3H8V1H6V3H5C3.89 3 3.01 3.9 3.01 5L3 19C3 20.1 3.89 21 5 21H19C20.1 21 21 20.1 21 19V5C21 3.9 20.1 3 19 3ZM19 19H5V9H19V19ZM19 7H5V5H19V7Z"
									fill="currentColor"
								/>
							</svg>
							View My Schedules
						</a>
					</div>

					<div class="bg-surface-100 rounded-md p-4">
						<h3 class="mb-2 font-semibold">How it works:</h3>
						<ol class="text-surface-700 list-inside list-decimal space-y-1">
							<li>Click "Start Chat" to begin a conversation with our AI assistant</li>
							<li>Describe your goals, constraints, and preferences naturally</li>
							<li>Our AI will understand and create a personalized schedule for you</li>
							<li>Review and export your schedule to your calendar</li>
						</ol>
					</div>
				</div>
			{:else}
				<div class="space-y-6 text-center">
					<div>
						<h2 class="text-surface-900 mb-4 text-3xl font-bold">
							Create Schedules Through Conversation
						</h2>
						<p class="text-surface-600 mx-auto mb-6 max-w-2xl">
							AI-powered calendar management for busy professionals. Simply chat with our AI
							assistant to describe your goals, constraints, and preferences. We'll create a
							personalized schedule tailored just for you.
						</p>
					</div>

					<div class="flex flex-col justify-center gap-4 sm:flex-row">
						<a
							href="/register"
							class="bg-primary-600 hover:bg-primary-700 inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3 font-medium text-white transition-colors"
						>
							<svg
								width="20"
								height="20"
								viewBox="0 0 24 24"
								fill="none"
								xmlns="http://www.w3.org/2000/svg"
							>
								<path
									d="M12 2C13.1 2 14 2.9 14 4C14 5.1 13.1 6 12 6C10.9 6 10 5.1 10 4C10 2.9 10.9 2 12 2ZM21 9V7L15 1H5C3.89 1 3 1.89 3 3V21C3 22.11 3.89 23 5 23H19C20.11 23 21 22.11 21 21V9M19 9H14V4L19 9Z"
									fill="currentColor"
								/>
							</svg>
							Get Started - Create Account
						</a>

						<a
							href="/login"
							class="bg-surface-600 hover:bg-surface-700 rounded-lg px-6 py-3 font-medium text-white transition-colors"
						>
							Sign In
						</a>
					</div>

					<div class="bg-surface-100 rounded-md p-6">
						<h3 class="mb-4 text-lg font-semibold">How it works:</h3>
						<div class="grid gap-4 text-left md:grid-cols-3">
							<div class="text-center">
								<div
									class="bg-primary-100 text-primary-700 mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full text-xl font-bold"
								>
									1
								</div>
								<h4 class="mb-2 font-medium">Chat Naturally</h4>
								<p class="text-surface-600 text-sm">
									Tell our AI assistant about your goals, work schedule, and personal preferences in
									plain English.
								</p>
							</div>
							<div class="text-center">
								<div
									class="bg-primary-100 text-primary-700 mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full text-xl font-bold"
								>
									2
								</div>
								<h4 class="mb-2 font-medium">AI Creates Schedule</h4>
								<p class="text-surface-600 text-sm">
									Our AI understands your needs and builds a personalized schedule with smart
									conflict resolution.
								</p>
							</div>
							<div class="text-center">
								<div
									class="bg-primary-100 text-primary-700 mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full text-xl font-bold"
								>
									3
								</div>
								<h4 class="mb-2 font-medium">Export & Use</h4>
								<p class="text-surface-600 text-sm">
									Download your schedule as an ICS file and import it into your favorite calendar
									application.
								</p>
							</div>
						</div>
					</div>
				</div>
			{/if}
		</div>
	</div>
</section>
