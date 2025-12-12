<script lang="ts">
	import { createEventDispatcher } from 'svelte';

	export let placeholder = 'Type your message...';
	export let disabled = false;

	const dispatch = createEventDispatcher<{ submit: { answer: string } }>();

	let inputValue = '';
	let textarea: HTMLTextAreaElement;

	function handleSubmit() {
		const answer = inputValue.trim();
		if (answer && !disabled) {
			dispatch('submit', { answer });
			inputValue = '';
			// Reset textarea height
			if (textarea) {
				textarea.style.height = 'auto';
			}
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			handleSubmit();
		}
	}

	function adjustHeight() {
		if (textarea) {
			textarea.style.height = 'auto';
			textarea.style.height = `${textarea.scrollHeight}px`;
		}
	}
</script>

<div class="chat-input-container">
	<div class="input-wrapper">
		<textarea
			bind:this={textarea}
			bind:value={inputValue}
			{placeholder}
			{disabled}
			on:keydown={handleKeydown}
			on:input={adjustHeight}
			rows="1"
			class="chat-textarea"
		></textarea>

		<button
			type="button"
			class="send-button"
			on:click={handleSubmit}
			disabled={!inputValue.trim() || disabled}
			aria-label="Send message"
		>
			<svg
				width="20"
				height="20"
				viewBox="0 0 24 24"
				fill="none"
				xmlns="http://www.w3.org/2000/svg"
			>
				<path d="M2 21L23 12L2 3V10L17 12L2 14V21Z" fill="currentColor" />
			</svg>
		</button>
	</div>

	<div class="input-footer">
		<span class="input-hint"> Press Enter to send, Shift+Enter for new line </span>
	</div>
</div>

<style>
	.chat-input-container {
		border-top: 1px solid var(--color-surface-200);
		background-color: var(--color-surface-50);
		padding: 1rem;
	}

	.input-wrapper {
		display: flex;
		align-items: flex-end;
		gap: 0.75rem;
		background-color: white;
		border: 1px solid var(--color-surface-200);
		border-radius: 0.5rem;
		padding: 0.75rem;
		transition: border-color 0.2s ease;
	}

	.input-wrapper:focus-within {
		border-color: var(--color-primary-500);
		box-shadow: 0 0 0 3px rgba(var(--color-primary-500-rgb), 0.1);
	}

	.chat-textarea {
		flex: 1;
		border: none;
		outline: none;
		resize: none;
		min-height: 1.25rem;
		max-height: 8rem;
		font-size: 0.875rem;
		line-height: 1.25rem;
		color: var(--color-surface-900);
		background: transparent;
		font-family: inherit;
	}

	.chat-textarea::placeholder {
		color: var(--color-surface-500);
	}

	.chat-textarea:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.send-button {
		flex-shrink: 0;
		width: 2.5rem;
		height: 2.5rem;
		border: none;
		border-radius: 0.375rem;
		background-color: var(--color-primary-500);
		color: white;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		transition: background-color 0.2s ease;
	}

	.send-button:hover:not(:disabled) {
		background-color: var(--color-primary-600);
	}

	.send-button:disabled {
		background-color: var(--color-surface-300);
		color: var(--color-surface-500);
		cursor: not-allowed;
	}

	.send-button svg {
		transition: transform 0.2s ease;
	}

	.send-button:active svg {
		transform: scale(0.95);
	}

	.input-footer {
		margin-top: 0.5rem;
		text-align: center;
	}

	.input-hint {
		font-size: 0.75rem;
		color: var(--color-surface-500);
	}
</style>
