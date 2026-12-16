<script lang="ts">
	// Kerangka halaman: kepala (judul, keterangan, tombol aksi) di atas pita putih, lalu isi.
	import type { Snippet } from 'svelte';
	let {
		judul,
		keterangan = '',
		aksi,
		children
	}: { judul: string; keterangan?: string; aksi?: Snippet; children: Snippet } = $props();
</script>

<div class="bg-card border-b px-6 py-4 print:border-0 print:px-0">
	<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
		<div class="min-w-0">
			<h1 class="truncate text-lg font-semibold tracking-tight">{judul}</h1>
			{#if keterangan}<p class="text-muted-foreground mt-0.5 text-[13px]">{keterangan}</p>{/if}
		</div>
		{#if aksi}<div class="flex flex-wrap items-center gap-2 print:hidden">{@render aksi()}</div>{/if}
	</div>
</div>
<div class="px-6 py-5 print:px-0">{@render children()}</div>
