<script lang="ts">
	export let progress: number; // 0-100
	export let label: string = '';
	export let showPercentage: boolean = true;
	export let stages: Array<{ name: string; completed: boolean; current: boolean }> = [];
	export let showStages: boolean = false;
</script>

<div class="progress-container">
	{#if showStages && stages.length > 0}
		<div class="stages-container">
			{#each stages as stage (stage.name)}
				<div class="stage" class:completed={stage.completed} class:current={stage.current}>
					<div class="stage-dot"></div>
					<span class="stage-name">{stage.name}</span>
				</div>
			{/each}
		</div>
	{/if}

	{#if label}
		<div class="progress-label">
			<span>{label}</span>
			{#if showPercentage}
				<span class="progress-percentage">{progress}%</span>
			{/if}
		</div>
	{/if}

	<div
		class="progress-bar"
		role="progressbar"
		aria-valuenow={progress}
		aria-valuemin="0"
		aria-valuemax="100"
	>
		<div class="progress-fill" style="width: {progress}%"></div>
	</div>
</div>

<style>
	.progress-container {
		width: 100%;
	}

	.stages-container {
		display: flex;
		justify-content: space-between;
		margin-bottom: 1rem;
		padding: 0 0.5rem;
	}

	.stage {
		display: flex;
		flex-direction: column;
		align-items: center;
		flex: 1;
		position: relative;
		opacity: 0.5;
		transition: opacity 0.3s ease;
	}

	.stage.completed {
		opacity: 1;
	}

	.stage.current {
		opacity: 1;
	}

	.stage-dot {
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 50%;
		background-color: var(--color-surface-300);
		margin-bottom: 0.25rem;
		transition: background-color 0.3s ease;
	}

	.stage.completed .stage-dot {
		background-color: var(--color-success-500);
	}

	.stage.current .stage-dot {
		background-color: var(--color-primary-500);
		animation: pulse 2s infinite;
	}

	.stage-name {
		font-size: 0.75rem;
		color: var(--color-surface-600);
		text-align: center;
		font-weight: 500;
	}

	.stage.completed .stage-name {
		color: var(--color-success-700);
		font-weight: 600;
	}

	.stage.current .stage-name {
		color: var(--color-primary-700);
		font-weight: 600;
	}

	@keyframes pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.2);
		}
	}

	.progress-label {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 0.5rem;
		font-size: 0.875rem;
		color: var(--color-surface-600);
	}

	.progress-percentage {
		font-weight: 600;
		color: var(--color-primary-600);
	}

	.progress-bar {
		width: 100%;
		height: 0.5rem;
		background-color: var(--color-surface-200);
		border-radius: 0.25rem;
		overflow: hidden;
		position: relative;
	}

	.progress-fill {
		height: 100%;
		background: linear-gradient(90deg, var(--color-primary-500), var(--color-primary-600));
		border-radius: 0.25rem;
		transition: width 0.5s ease;
		position: relative;
	}

	.progress-fill::after {
		content: '';
		position: absolute;
		top: 0;
		left: 0;
		bottom: 0;
		right: 0;
		background: linear-gradient(
			90deg,
			transparent 0%,
			rgba(255, 255, 255, 0.3) 50%,
			transparent 100%
		);
		animation: shimmer 2s infinite;
	}

	@keyframes shimmer {
		0% {
			transform: translateX(-100%);
		}
		100% {
			transform: translateX(100%);
		}
	}
</style>
