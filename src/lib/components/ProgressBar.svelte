<script lang="ts">
	export let progress: number; // 0-100
	export let label: string = '';
	export let showPercentage: boolean = true;
</script>

<div class="progress-container">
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
	}

	.progress-fill {
		height: 100%;
		background: linear-gradient(90deg, var(--color-primary-500), var(--color-primary-600));
		border-radius: 0.25rem;
		transition: width 0.3s ease;
	}
</style>
