<script lang="ts">
	import { resolve } from '$app/paths';
	import { isAuthenticated } from '$lib/stores/auth';
</script>

<svelte:head>
	<title>Autocal</title>
	<meta name="description" content="AI-powered calendar management" />
</svelte:head>

<section class="w-full py-12 md:py-24 lg:py-32">
	<div class="flex flex-col items-center justify-center space-y-6 px-4 md:px-6">
		<!-- Authenticated User Card -->
		{#if $isAuthenticated}
			<div class="card w-full max-w-2xl">
				<header class="p-6 pb-4">
					<h2 class="h2">Welcome back!</h2>
				</header>

				<div class="space-y-6 p-6 pt-0">
					<p class="text-surface-600-200-token">
						Ready to create your personalized schedule? Let's start a conversation with our AI
						assistant!
					</p>

					<div class="flex flex-col justify-center gap-4 sm:flex-row">
						<a href={resolve("/chat/")} class="btn btn-filled gap-2">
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
							New Schedule
						</a>

						<a href={resolve("/schedules/")} class="btn btn-outlined gap-2">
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

					<!-- Wizard Progress Bar -->
					<div class="space-y-4">
						<h3 class="h4">Schedule Creation Process</h3>
						<div class="flex items-center justify-between">
							<div class="flex flex-col items-center">
								<div
									class="bg-primary-500 flex h-10 w-10 items-center justify-center rounded-full text-white"
								>
									<span class="text-sm font-bold">1</span>
								</div>
								<span class="text-surface-600 mt-2 text-xs">Chat</span>
							</div>
							<div class="flex-1 px-4">
								<progress class="progress" value="0" max="100"></progress>
							</div>
							<div class="flex flex-col items-center opacity-50">
								<div
									class="bg-surface-300 text-surface-600 flex h-10 w-10 items-center justify-center rounded-full"
								>
									<span class="text-sm font-bold">2</span>
								</div>
								<span class="text-surface-600 mt-2 text-xs">AI Processing</span>
							</div>
							<div class="flex-1 px-4">
								<progress class="progress" value="0" max="100"></progress>
							</div>
							<div class="flex flex-col items-center opacity-50">
								<div
									class="bg-surface-300 text-surface-600 flex h-10 w-10 items-center justify-center rounded-full"
								>
									<span class="text-sm font-bold">3</span>
								</div>
								<span class="text-surface-600 mt-2 text-xs">Schedule Ready</span>
							</div>
						</div>
					</div>

					<div class="card bg-surface-100-50-token">
						<div class="p-4">
							<h4 class="h4 mb-3">How it works:</h4>
							<ol class="text-surface-700 list-inside list-decimal space-y-2">
								<li>Click "New Schedule" to begin a conversation with our AI assistant</li>
								<li>Describe your goals, constraints, and preferences naturally</li>
								<li>Our AI will understand and create a personalized schedule for you</li>
								<li>Review and export your schedule to your calendar</li>
							</ol>
						</div>
					</div>
				</div>
			</div>

			<!-- Non-Authenticated User Card -->
		{:else}
			<div class="card w-full max-w-4xl">
				<div class="space-y-6 p-6 text-center">
					<div>
						<h1 class="h1 mb-4">Create Schedules Through Conversation</h1>
						<p class="text-surface-600-200-token mx-auto mb-6 max-w-2xl text-lg">
							AI-powered calendar management for busy professionals. Simply chat with our AI
							assistant to describe your goals, constraints, and preferences. We'll create a
							personalized schedule tailored just for you.
						</p>
					</div>

					<div class="flex flex-col justify-center gap-4 sm:flex-row">
						<a href={resolve("/register/")} class="btn btn-filled-lg gap-2">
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

						<a href={resolve("/login/")} class="btn btn-outlined-lg"> Sign In </a>
					</div>

					<!-- Wizard Progress Bar -->
					<div class="mx-auto max-w-2xl space-y-4">
						<h3 class="h3">The Process</h3>
						<div class="flex items-center justify-between">
							<div class="flex flex-col items-center">
								<div
									class="bg-primary-500 flex h-12 w-12 items-center justify-center rounded-full text-white shadow-lg"
								>
									<svg
										width="24"
										height="24"
										viewBox="0 0 24 24"
										fill="none"
										xmlns="http://www.w3.org/2000/svg"
									>
										<path
											d="M12 2C13.1 2 14 2.9 14 4C14 5.1 13.1 6 12 6C10.9 6 10 5.1 10 4C10 2.9 10.9 2 12 2ZM21 9V7L15 1H5C3.89 1 3 1.89 3 3V21C3 22.11 3.89 23 5 23H19C20.11 23 21 22.11 21 21V9M19 9H14V4L19 9Z"
											fill="currentColor"
										/>
									</svg>
								</div>
								<span class="mt-2 text-sm font-medium">Chat</span>
								<span class="text-surface-600 text-xs">Natural conversation</span>
							</div>
							<div class="flex-1 px-4">
								<progress class="progress" value="0" max="100"></progress>
							</div>
							<div class="flex flex-col items-center opacity-60">
								<div
									class="bg-surface-300 text-surface-600 flex h-12 w-12 items-center justify-center rounded-full"
								>
									<svg
										width="24"
										height="24"
										viewBox="0 0 24 24"
										fill="none"
										xmlns="http://www.w3.org/2000/svg"
									>
										<path
											d="M9 3V4H4V6H5V19C5 20.1 5.9 21 7 21H17C18.1 21 19 20.1 19 19V6H20V4H15V3H9ZM7 6H17V19H7V6ZM9 8V17H11V8H9ZM13 8V17H15V8H13Z"
											fill="currentColor"
										/>
									</svg>
								</div>
								<span class="mt-2 text-sm font-medium">AI Processing</span>
								<span class="text-surface-600 text-xs">Smart scheduling</span>
							</div>
							<div class="flex-1 px-4">
								<progress class="progress" value="0" max="100"></progress>
							</div>
							<div class="flex flex-col items-center opacity-60">
								<div
									class="bg-surface-300 text-surface-600 flex h-12 w-12 items-center justify-center rounded-full"
								>
									<svg
										width="24"
										height="24"
										viewBox="0 0 24 24"
										fill="none"
										xmlns="http://www.w3.org/2000/svg"
									>
										<path
											d="M19 3H18V1H16V3H8V1H6V3H5C3.89 3 3.01 3.9 3.01 5L3 19C3 20.1 3.89 21 5 21H19C20.1 21 21 20.1 21 19V5C21 3.9 20.1 3 19 3ZM19 19H5V9H19V19ZM19 7H5V5H19V7Z"
											fill="currentColor"
										/>
									</svg>
								</div>
								<span class="mt-2 text-sm font-medium">Schedule Ready</span>
								<span class="text-surface-600 text-xs">Export & use</span>
							</div>
						</div>
					</div>

					<div class="card bg-surface-100-50-token mx-auto max-w-4xl">
						<div class="p-6">
							<h4 class="h4 mb-6 text-center">How it works:</h4>
							<div class="grid gap-6 text-left md:grid-cols-3">
								<div class="text-center">
									<div
										class="bg-primary-500 text-primary-50 mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full text-2xl font-bold shadow-lg"
									>
										1
									</div>
									<h5 class="h5 mb-3">Chat Naturally</h5>
									<p class="text-surface-600-200-token">
										Tell our AI assistant about your goals, work schedule, and personal preferences
										in plain English.
									</p>
								</div>
								<div class="text-center">
									<div
										class="bg-primary-500 text-primary-50 mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full text-2xl font-bold shadow-lg"
									>
										2
									</div>
									<h5 class="h5 mb-3">AI Creates Schedule</h5>
									<p class="text-surface-600-200-token">
										Our AI understands your needs and builds a personalized schedule with smart
										conflict resolution.
									</p>
								</div>
								<div class="text-center">
									<div
										class="bg-primary-500 text-primary-50 mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full text-2xl font-bold shadow-lg"
									>
										3
									</div>
									<h5 class="h5 mb-3">Export & Use</h5>
									<p class="text-surface-600-200-token">
										Download your schedule as an ICS file and import it into your favorite calendar
										application.
									</p>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		{/if}
	</div>
</section>
