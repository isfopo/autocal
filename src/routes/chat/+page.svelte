<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	import { authStore } from '$lib/stores/auth';
	import ProgressBar from '$lib/components/ProgressBar.svelte';
	import ChatMessage from '$lib/components/ChatMessage.svelte';
	import ChatInput from '$lib/components/ChatInput.svelte';

	let conversationId = '';
	let messages: Array<{ role: 'user' | 'assistant'; content: string; timestamp: Date }> = [];
	let currentQuestion: string | null = null;
	let isComplete = false;
	let progress = 0;
	let isLoading = false;

	// Subscribe to auth store
	let userId = '';
	authStore.subscribe((state) => {
		userId = state.user?.id || '';
		if (!state.isAuthenticated) {
			goto('/login');
		}
	});

	onMount(async () => {
		if (!userId) return;

		try {
			// Start new conversation
			const response = await fetch('/api/conversation/start', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ userId })
			});

			if (!response.ok) throw new Error('Failed to start conversation');

			const data = await response.json();
			conversationId = data.conversationId;
			currentQuestion = data.question;
			progress = data.progress;

			// Add initial assistant message
			messages = [
				{
					role: 'assistant',
					content: `Hi! I'm here to help you create a personalized schedule. Let's start by learning about your goals and preferences.\n\n${currentQuestion}`,
					timestamp: new Date()
				}
			];
		} catch (error) {
			console.error('Failed to start conversation:', error);
			// Handle error - maybe show a message or redirect
		}
	});

	async function submitAnswer(event: CustomEvent<{ answer: string }>) {
		const answer = event.detail.answer;
		if (!conversationId || !currentQuestion) return;

		isLoading = true;

		try {
			// Add user message to chat
			messages = [
				...messages,
				{
					role: 'user',
					content: answer,
					timestamp: new Date()
				}
			];

			// Submit answer to API
			const response = await fetch('/api/conversation/continue', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					conversationId,
					answer,
					questionId: currentQuestion // This should be the question ID, not text
				})
			});

			if (!response.ok) throw new Error('Failed to submit answer');

			const data = await response.json();

			if (data.isComplete) {
				isComplete = true;
				progress = 100;

				// Add completion message
				messages = [
					...messages,
					{
						role: 'assistant',
						content:
							'Great! I have all the information I need to create your personalized schedule. Let me generate that for you now...',
						timestamp: new Date()
					}
				];

				// Trigger schedule generation
				setTimeout(() => {
					goto('/schedules');
				}, 2000);
			} else {
				currentQuestion = data.question;
				progress = data.progress;

				// Add next question
				messages = [
					...messages,
					{
						role: 'assistant',
						content: data.question,
						timestamp: new Date()
					}
				];
			}
		} catch (error) {
			console.error('Failed to submit answer:', error);
			// Handle error - show error message
		} finally {
			isLoading = false;
		}
	}
</script>

<svelte:head>
	<title>Schedule Chat - AutoCal</title>
</svelte:head>

<div class="container mx-auto max-w-4xl px-4 py-8">
	<div class="card p-6">
		<header class="mb-6">
			<h1 class="h1 mb-2">Let's Create Your Schedule</h1>
			<p class="text-surface-600-200-token mb-4">
				Tell me about your goals and I'll help you build a personalized schedule that works for you.
			</p>

			{#if !isComplete}
				<ProgressBar {progress} label="Conversation Progress" />
			{/if}
		</header>

		<div class="chat-container">
			<div class="messages mb-6 max-h-96 space-y-4 overflow-y-auto">
				{#each messages as message (message.timestamp)}
					<ChatMessage {message} />
				{/each}

				{#if isLoading}
					<div class="text-surface-500 flex items-center space-x-2">
						<div class="border-primary-500 h-4 w-4 animate-spin rounded-full border-b-2"></div>
						<span>Thinking...</span>
					</div>
				{/if}
			</div>

			{#if !isComplete && currentQuestion}
				<ChatInput
					on:submit={submitAnswer}
					disabled={isLoading}
					placeholder="Type your answer here..."
				/>
			{/if}

			{#if isComplete}
				<div class="py-8 text-center">
					<div
						class="border-primary-500 mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-b-2"
					></div>
					<p class="text-lg font-medium">Generating your schedule...</p>
					<p class="text-surface-600-200-token">This will just take a moment.</p>
				</div>
			{/if}
		</div>
	</div>
</div>

<style>
	.chat-container {
		min-height: 500px;
	}

	.messages {
		scroll-behavior: smooth;
	}
</style>
