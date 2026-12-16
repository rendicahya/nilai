<script lang="ts">
	import { HURUF_PARALEL } from '$lib/domain/kelas';

	// Pilihan huruf kelas paralel; "" berarti tanpa kelas paralel
	let { value = $bindable(''), id }: { value?: string; id?: string } = $props();
</script>

<select
	{id}
	bind:value
	class="bg-card dark:bg-input/30 border-input focus-visible:border-ring focus-visible:ring-ring/30 h-8 w-20 shrink-0 rounded-md border px-2 text-[13px] shadow-xs outline-none focus-visible:ring-2"
>
	<option value="">—</option>
	{#each HURUF_PARALEL as h (h)}
		<option value={h}>{h}</option>
	{/each}
</select>
