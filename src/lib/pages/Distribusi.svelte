<script lang="ts">
	import Halaman from '$lib/components/Halaman.svelte';
	import { Button } from '$lib/components/ui/button';
	import { formatNilai, formatPersen, hitungDistribusi, hitungRekap } from '$lib/domain/nilai';
	import { warnaHuruf, warnaNilai } from '$lib/warna';
	import { unduhCSV, type Sel } from '$lib/ekspor';
	import type { Kelas } from '$lib/domain/types';
	import { namaKelas } from '$lib/domain/kelas';
	import Download from '@lucide/svelte/icons/download';
	import Printer from '@lucide/svelte/icons/printer';

	let { kelas }: { kelas: Kelas } = $props();
	const rekap = $derived(hitungRekap(kelas));
	const d = $derived(hitungDistribusi(kelas, rekap));
	const maksHuruf = $derived(Math.max(1, ...d.perHuruf.map((h) => h.jumlah)));
	const maksSebaran = $derived(Math.max(1, ...d.sebaran.map((s) => s.jumlah)));
	const f = (v: number | null) => (v === null ? '–' : formatNilai(v));

	function ekspor() {
		const rows: Sel[][] = [
			['Nilai', 'Jumlah', 'Persentase'],
			...d.perHuruf.map((h) => [h.huruf, h.jumlah, formatPersen(h.persen)]),
			['Total', rekap.baris.length, formatPersen(d.perHuruf.reduce((s, h) => s + h.persen, 0))],
			[],
			['Ringkasan Nilai Akhir'],
			['Jumlah mahasiswa', d.ringkasan.jumlah],
			['Rata-rata', d.ringkasan.rata],
			['Median', d.ringkasan.median],
			['Minimum', d.ringkasan.min],
			['Maksimum', d.ringkasan.max],
			['Simpangan baku', d.ringkasan.stdev],
			['Batas lulus (minimal)', kelas.rekap.batasLulus],
			['Lulus', d.ringkasan.lulus],
			['Tidak lulus', d.ringkasan.tidakLulus],
			['Persentase lulus', formatPersen(d.ringkasan.persenLulus)],
			[],
			['Rentang Nilai Akhir', 'Jumlah'],
			...d.sebaran.map((s) => [s.label, s.jumlah]),
			[],
			['Komponen', 'Rata-rata', 'Median', 'Min', 'Max', 'Std. Dev', '% Lulus', ...d.huruf],
			...d.perKomponen.map((k) => [k.label, k.rata, k.median, k.min, k.max, k.stdev, formatPersen(k.persenLulus), ...d.huruf.map((h) => k.huruf[h])])
		];
		unduhCSV(`Distribusi ${namaKelas(kelas)}`, rows);
	}
</script>

<Halaman judul="Distribusi" keterangan="Dihitung dari Rekap. Jumlah per huruf memakai batas di Bobot & batas nilai.">
	{#snippet aksi()}
		<Button variant="outline" onclick={ekspor} disabled={!rekap.baris.length}><Download /> Unduh CSV</Button>
		<Button variant="outline" onclick={() => window.print()}><Printer /> Cetak / PDF</Button>
	{/snippet}

	{#if rekap.komponen.length === 0 || rekap.baris.length === 0}
		<p class="text-muted-foreground">Belum ada data rekap.</p>
	{:else}
		<div class="flex flex-wrap items-start gap-6">
			<section>
				<h2 class="mb-1.5 text-sm font-medium">Distribusi nilai huruf</h2>
				<div class="border bg-card">
					<table class="grid-table">
						<thead><tr><th>Nilai</th><th class="num">Jumlah</th><th class="num">Persentase</th><th class="w-40"></th></tr></thead>
						<tbody>
							{#each d.perHuruf as h (h.huruf)}
								<tr>
									<td class="font-semibold" style={warnaHuruf(h.huruf)}>{h.huruf}</td>
									<td class="num">{h.jumlah}</td>
									<td class="num">{formatPersen(h.persen)}</td>
									<td><div class="bg-primary/70 h-2.5" style="width: {(h.jumlah / maksHuruf) * 100}%"></div></td>
								</tr>
							{/each}
							<tr class="stat">
								<td>Total</td>
								<td class="num">{d.perHuruf.reduce((s, h) => s + h.jumlah, 0)}</td>
								<td class="num">{formatPersen(d.perHuruf.reduce((s, h) => s + h.persen, 0))}</td>
								<td></td>
							</tr>
						</tbody>
					</table>
				</div>
			</section>

			<section>
				<h2 class="mb-1.5 text-sm font-medium">Ringkasan nilai akhir</h2>
				<div class="border bg-card">
					<table class="grid-table">
						<tbody>
							<tr><td>Jumlah mahasiswa</td><td class="num">{d.ringkasan.jumlah}</td></tr>
							<tr><td>Rata-rata</td><td class="num">{f(d.ringkasan.rata)}</td></tr>
							<tr><td>Median</td><td class="num">{f(d.ringkasan.median)}</td></tr>
							<tr><td>Minimum</td><td class="num">{f(d.ringkasan.min)}</td></tr>
							<tr><td>Maksimum</td><td class="num">{f(d.ringkasan.max)}</td></tr>
							<tr><td>Simpangan baku</td><td class="num">{f(d.ringkasan.stdev)}</td></tr>
							<tr>
								<td>Batas lulus (minimal)</td>
								<td class="num"><a class="text-primary hover:underline" href="#/kelas/{kelas.id}/bobot" title="Ubah di Bobot & batas nilai">{kelas.rekap.batasLulus}</a></td>
							</tr>
							<tr><td>Lulus</td><td class="num">{d.ringkasan.lulus}</td></tr>
							<tr><td>Tidak lulus</td><td class="num">{d.ringkasan.tidakLulus}</td></tr>
							<tr class="stat"><td>Persentase lulus</td><td class="num">{formatPersen(d.ringkasan.persenLulus)}</td></tr>
						</tbody>
					</table>
				</div>
			</section>

			<section>
				<h2 class="mb-1.5 text-sm font-medium">Sebaran nilai akhir</h2>
				<div class="border bg-card">
					<table class="grid-table">
						<thead><tr><th>Rentang</th><th class="num">Jumlah</th><th class="w-40"></th></tr></thead>
						<tbody>
							{#each d.sebaran as s (s.label)}
								<tr>
									<td class="font-mono">{s.label}</td>
									<td class="num">{s.jumlah}</td>
									<td><div class="bg-primary/70 h-2.5" style="width: {(s.jumlah / maksSebaran) * 100}%"></div></td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</section>
		</div>

		<section class="mt-6">
			<h2 class="mb-1.5 text-sm font-medium">Statistik per komponen</h2>
			<div class="inline-block max-w-full overflow-auto border bg-card">
				<table class="grid-table">
					<thead>
						<tr>
							<th>Komponen</th>
							<th class="num">Rata-rata</th>
							<th class="num">Median</th>
							<th class="num">Min</th>
							<th class="num">Max</th>
							<th class="num">Std. Dev</th>
							<th class="num">% Lulus</th>
							{#each d.huruf as h (h)}<th class="num">{h}</th>{/each}
						</tr>
					</thead>
					<tbody>
						{#each d.perKomponen as k, i (i)}
							<tr class={i === d.perKomponen.length - 1 ? 'stat' : ''}>
								<td>{k.label}</td>
								<td class="num" style={warnaNilai(k.rata)}>{f(k.rata)}</td>
								<td class="num">{f(k.median)}</td>
								<td class="num">{f(k.min)}</td>
								<td class="num">{f(k.max)}</td>
								<td class="num">{f(k.stdev)}</td>
								<td class="num">{formatPersen(k.persenLulus)}</td>
								{#each d.huruf as h (h)}<td class="num">{k.huruf[h]}</td>{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/if}
</Halaman>
