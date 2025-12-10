<script lang="ts">
	import { onMount } from 'svelte';

	let message = $state('');
	let response = $state({});

	onMount(() => {
		fetchData();
	});

	const fetchData = async () => {
		const res = await fetch('/api/hello');
		const json = await res.json();

		response = json;
		message = json.message;
	};
</script>

<svelte:head>
	<title>Hono + SvelteKit Starter</title>
	<meta name="description" content="Hono + SvelteKit starter app" />
</svelte:head>

<section class="w-full py-12 md:py-24 lg:py-32">
	<div class="flex flex-col items-center justify-center space-y-6 px-4 md:px-6">
		<!-- Skeleton UI Card using Tailwind classes with Skeleton theme -->
		<div class="card bg-surface-variant rounded-container w-full max-w-2xl p-6 shadow-lg">
			<h2 class="text-surface-900 mb-4 text-2xl font-bold">Hono + SvelteKit + Skeleton UI</h2>
			<p class="text-surface-600 mb-4">Here is the response to your API call:</p>

			<h1
				class="text-surface-900 text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl lg:text-6xl/none"
			>
				{!message ? 'Loading...' : message}
			</h1>

			<code class="bg-surface-900 text-surface-50 mt-4 block rounded-md p-4">
				<pre>{JSON.stringify(response, null, 2)}</pre>
			</code>
		</div>
	</div>
</section>
