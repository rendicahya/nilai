<script lang="ts">
	import { HURUF_PARALEL } from '$lib/domain/kelas';

	// Pilihan huruf kelas paralel; "" berarti tanpa kelas paralel
	let { value = $bindable(''), id }: { value?: string; id?: string } = $props();
</script>

<select
	{id}
	bind:value
	class="bg-input/20 dark:bg-input/30 border-input focus-visible:border-ring focus-visible:ring-ring/30 h-7 w-20 shrink-0 rounded-md border px-1.5 text-sm outline-none focus-visible:ring-2 md:text-xs/relaxed"
>
	<option value="">—</option>
	{#each HURUF_PARALEL as h (h)}
		<option value={h}>{h}</option>
	{/each}
</select>
