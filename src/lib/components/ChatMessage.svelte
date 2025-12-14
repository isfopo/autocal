<script lang="ts">
	export let message: {
		role: 'user' | 'assistant';
		content: string;
		timestamp: Date;
		isStreaming?: boolean;
		streamedContent?: string;
	};
</script>

<div class="message message-{message.role}" class:message>
	<div class="message-avatar">
		{#if message.role === 'assistant'}
			<div class="avatar assistant">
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
			</div>
		{:else}
			<div class="avatar user">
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
			</div>
		{/if}
	</div>

	<div class="message-content">
		<div class="message-text">
			{#if message.isStreaming}
				<span class="streaming-text">{message.streamedContent || ''}</span>
				<span class="cursor">|</span>
			{:else}
				{message.content}
			{/if}
		</div>
		<div class="message-time">
			{new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
		</div>
	</div>
</div>

<style>
	.message {
		display: flex;
		gap: 0.75rem;
		margin-bottom: 1rem;
		padding: 1rem;
		border-radius: 0.5rem;
		max-width: 80%;
	}

	.message-user {
		margin-left: auto;
		flex-direction: row-reverse;
		background-color: var(--color-primary-500);
		color: white;
	}

	.message-assistant {
		background-color: var(--color-surface-100);
		border: 1px solid var(--color-surface-200);
	}

	.message-avatar {
		flex-shrink: 0;
		margin-top: 0.25rem;
	}

	.avatar {
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		font-weight: 600;
	}

	.avatar.assistant {
		background-color: var(--color-primary-100);
		color: var(--color-primary-700);
	}

	.avatar.user {
		background-color: var(--color-primary-600);
		color: white;
	}

	.message-content {
		flex: 1;
		min-width: 0;
	}

	.message-text {
	    color: var(--color-secondary-600);
		margin-bottom: 0.25rem;
		line-height: 1.5;
		white-space: pre-wrap;
		word-wrap: break-word;
	}

	.message-user .message-text {
		text-align: right;
	}

	.message-time {
		font-size: 0.75rem;
		color: var(--color-surface-500);
		opacity: 0.7;
	}

	.message-user .message-time {
		text-align: right;
	}

	/* Streaming animation */
	.streaming-text {
		display: inline;
	}

	.cursor {
		display: inline-block;
		animation: blink 1s infinite;
		font-weight: bold;
		color: var(--color-primary-500);
	}

	@keyframes blink {
		0%,
		50% {
			opacity: 1;
		}
		51%,
		100% {
			opacity: 0;
		}
	}
</style>
