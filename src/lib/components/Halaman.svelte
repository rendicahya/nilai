<script lang="ts">
	// Kerangka halaman: judul, keterangan, tombol aksi, isi.
	import type { Snippet } from 'svelte';
	let {
		judul,
		keterangan = '',
		aksi,
		children
	}: { judul: string; keterangan?: string; aksi?: Snippet; children: Snippet } = $props();
</script>

<div class="px-5 py-4">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div class="min-w-0">
			<h1 class="truncate text-base font-semibold">{judul}</h1>
			{#if keterangan}<p class="text-muted-foreground text-xs">{keterangan}</p>{/if}
		</div>
		{#if aksi}<div class="flex flex-wrap items-center gap-1.5">{@render aksi()}</div>{/if}
	</div>
	<div class="mt-3">{@render children()}</div>
</div>
