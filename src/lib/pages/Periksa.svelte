<script lang="ts">
	import Halaman from '$lib/components/Halaman.svelte';
	import { periksaData } from '$lib/domain/kelas';
	import type { Kelas } from '$lib/domain/types';

	let { kelas }: { kelas: Kelas } = $props();
	const temuan = $derived(periksaData(kelas));
</script>

<Halaman judul="Periksa data" keterangan="Data yang kosong, ganda, atau tidak valid. Diperbarui otomatis setiap ada perubahan.">
	{#if temuan.length === 0}
		<p class="border bg-card px-4 py-3">Tidak ada masalah yang ditemukan.</p>
	{:else}
		<div class="inline-block max-w-full overflow-auto border bg-card">
			<table class="grid-table">
				<thead><tr><th>Bagian</th><th class="min-w-96">Temuan</th></tr></thead>
				<tbody>
					{#each temuan as t, i (i)}
						<tr><td class="font-medium">{t.bagian}</td><td class="whitespace-normal!">{t.pesan}</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="text-muted-foreground mt-2 text-xs">{temuan.length} temuan. "No." merujuk ke nomor urut di daftar mahasiswa.</p>
	{/if}
</Halaman>
