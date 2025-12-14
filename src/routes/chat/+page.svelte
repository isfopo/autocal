<script lang="ts">
	import { goto } from '$app/navigation';
    import { resolve } from '$app/paths';

	import { onMount } from 'svelte';
	import { authStore } from '$lib/stores/auth';
	import ProgressBar from '$lib/components/ProgressBar.svelte';
	import ChatMessage from '$lib/components/ChatMessage.svelte';
	import ChatInput from '$lib/components/ChatInput.svelte';

	let conversationId = '';
	let messages: Array<{
		role: 'user' | 'assistant';
		content: string;
		timestamp: Date;
		isStreaming?: boolean;
		streamedContent?: string;
	}> = [];
	let isComplete = false;
	let progress = 0;
	let isLoading = false;
	let currentStreamingMessage: { index: number; content: string } | null = null;

	// Auto-scroll to bottom when messages change
	let messagesContainer: HTMLElement;

	// Conversation stages for progress tracking
	let conversationStages = [
		{ name: 'Goals', completed: false, current: false },
		{ name: 'Constraints', completed: false, current: false },
		{ name: 'Routine', completed: false, current: false },
		{ name: 'Habits', completed: false, current: false }
	];

	$: {
		const stageIndex = Math.floor((progress / 100) * conversationStages.length);
		conversationStages = conversationStages.map((stage, index) => ({
			...stage,
			completed: index < stageIndex,
			current: index === stageIndex && progress < 100
		}));
	}

	// Auto-scroll function
	function scrollToBottom() {
		if (messagesContainer && typeof window !== 'undefined') {
			setTimeout(() => {
				messagesContainer.scrollTop = messagesContainer.scrollHeight;
			}, 100);
		}
	}

	// Subscribe to auth store
	let userId = '';
	let getAuthHeaders: () => Record<string, string>;
	authStore.subscribe((state) => {
		userId = state.user?.id || '';
		getAuthHeaders = state.getAuthHeaders;
		if (!state.isAuthenticated && typeof window !== 'undefined') {
			goto(resolve('/login/'));
		}
	});

	onMount(async () => {
		if (!userId) return;

		try {
			// Start new conversation
			const response = await fetch('/api/conversation/start', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					...getAuthHeaders()
				},
				body: JSON.stringify({ userId })
			});

			if (!response.ok) throw new Error('Failed to start conversation');

			const data = await response.json();
			conversationId = data.conversationId;
			progress = data.progress;

			// Add initial assistant message
			messages = [
				{
					role: 'assistant',
					content: data.message,
					timestamp: new Date()
				}
			];
			scrollToBottom();
		} catch (error) {
			console.error('Failed to start conversation:', error);
			// Handle error - maybe show a message or redirect
		}
	});

	async function submitAnswer(event: CustomEvent<{ answer: string }>) {
		const answer = event.detail.answer;
		if (!conversationId) return;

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
			scrollToBottom();

			// Add streaming assistant message placeholder
			const assistantMessageIndex = messages.length;
			messages = [
				...messages,
				{
					role: 'assistant',
					content: '',
					timestamp: new Date(),
					isStreaming: true,
					streamedContent: ''
				}
			];

			currentStreamingMessage = { index: assistantMessageIndex, content: '' };

			// Submit answer to API
			const response = await fetch('/api/conversation/continue', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					...getAuthHeaders()
				},
				body: JSON.stringify({
					conversationId,
					answer
				})
			});

			if (!response.ok) throw new Error('Failed to submit answer');

			const data = await response.json();

			// Stream the response
			await streamResponse(data.message);

			// Update progress and completion status
			if (data.isComplete) {
				isComplete = true;
				progress = 100;

				// Trigger schedule generation
				setTimeout(() => {
					if (typeof window !== 'undefined') {
						goto('/schedules');
					}
				}, 2000);
			} else {
				progress = data.progress;
			}

			// Mark streaming as complete
			if (currentStreamingMessage) {
				messages[currentStreamingMessage.index].isStreaming = false;
				messages[currentStreamingMessage.index].content = currentStreamingMessage.content;
				messages[currentStreamingMessage.index].streamedContent = undefined;
				currentStreamingMessage = null;
			}
		} catch (error) {
			console.error('Failed to submit answer:', error);
			// Handle error - show error message
			if (currentStreamingMessage) {
				messages[currentStreamingMessage.index].isStreaming = false;
				messages[currentStreamingMessage.index].content =
					'Sorry, I encountered an error. Please try again.';
				currentStreamingMessage = null;
			}
		} finally {
			isLoading = false;
		}
	}

	async function streamResponse(fullContent: string) {
		if (!currentStreamingMessage) return;

		const words = fullContent.split(' ');
		let currentText = '';

		for (let i = 0; i < words.length; i++) {
			currentText += (i > 0 ? ' ' : '') + words[i];

			// Update the streaming message
			messages[currentStreamingMessage.index].streamedContent = currentText;
			currentStreamingMessage.content = currentText;

			// Force reactivity update
			messages = [...messages];

			// Scroll to bottom as content streams
			scrollToBottom();

			// Add a small delay for typing effect
			await new Promise((resolve) => setTimeout(resolve, 50));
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
				<ProgressBar
					{progress}
					label="Conversation Progress"
					stages={conversationStages}
					showStages={true}
				/>
			{/if}
		</header>

		<div class="chat-container">
			<div class="messages mb-6 max-h-96 space-y-4 overflow-y-auto" bind:this={messagesContainer}>
				{#each messages as message (message.timestamp)}
					<ChatMessage {message} />
				{/each}

				{#if isLoading && !currentStreamingMessage}
					<div class="typing-indicator">
						<div class="typing-dots">
							<span></span>
							<span></span>
							<span></span>
						</div>
						<span class="typing-text">Assistant is thinking...</span>
					</div>
				{/if}
			</div>

			{#if !isComplete}
				<ChatInput
					submit={submitAnswer}
					disabled={isLoading}
					placeholder="Tell me about your goals, schedule preferences, or anything else..."
				/>
			{/if}

			{#if isComplete}
				<div class="completion-section">
					<div class="completion-icon">
						<svg viewBox="0 0 24 24" fill="currentColor">
							<path
								d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM10 17L5 12L6.41 10.59L10 14.17L17.59 6.58L19 8L10 17Z"
							/>
						</svg>
					</div>
					<h3 class="completion-title">Conversation Complete!</h3>
					<p class="completion-message">
						I'm now generating your personalized schedule based on our conversation.
					</p>
					<div class="generation-spinner"></div>
					<p class="text-surface-600 mt-2 text-sm">This will just take a moment...</p>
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

	.typing-indicator {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 1rem;
		margin: 1rem 0;
		color: var(--color-primary-600);
		background-color: var(--color-surface-100);
		border: 1px solid var(--color-surface-200);
		border-radius: 0.5rem;
		max-width: 80%;
	}

	.typing-dots {
		display: flex;
		gap: 0.25rem;
	}

	.typing-dots span {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background-color: var(--color-primary-500);
		animation: typing 1.4s infinite ease-in-out;
	}

	.typing-dots span:nth-child(1) {
		animation-delay: -0.32s;
	}

	.typing-dots span:nth-child(2) {
		animation-delay: -0.16s;
	}

	.typing-text {
		color: var(--color-surface-600);
		font-size: 0.875rem;
		font-style: italic;
	}

	@keyframes typing {
		0%,
		80%,
		100% {
			transform: scale(0);
			opacity: 0.5;
		}
		40% {
			transform: scale(1);
			opacity: 1;
		}
	}

	.completion-section {
		text-align: center;
		padding: 2rem;
		background: linear-gradient(135deg, var(--color-primary-50) 0%, var(--color-success-50) 100%);
		border-radius: 0.75rem;
		border: 2px solid var(--color-primary-200);
		margin: 1rem 0;
	}

	.completion-icon {
		width: 3rem;
		height: 3rem;
		margin: 0 auto 1rem;
		color: var(--color-success-600);
	}

	.completion-title {
		font-size: 1.25rem;
		font-weight: 600;
		color: var(--color-success-800);
		margin-bottom: 0.5rem;
	}

	.completion-message {
		color: var(--color-success-700);
		margin-bottom: 1rem;
	}

	.generation-spinner {
		width: 2rem;
		height: 2rem;
		border: 3px solid var(--color-primary-200);
		border-top: 3px solid var(--color-primary-600);
		border-radius: 50%;
		animation: spin 1s linear infinite;
		margin: 0 auto;
	}

	@keyframes spin {
		0% {
			transform: rotate(0deg);
		}
		100% {
			transform: rotate(360deg);
		}
	}
</style>
