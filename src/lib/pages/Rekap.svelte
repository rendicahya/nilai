<script lang="ts">
	import Halaman from '$lib/components/Halaman.svelte';
	import NilaiInput from '$lib/components/NilaiInput.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Alert from '$lib/components/ui/alert';
	import { appState } from '$lib/store.svelte';
	import { formatNilai, hitungRekap, type Statistik } from '$lib/domain/nilai';
	import { namaKelas, nilaiKosong } from '$lib/domain/kelas';
	import { warnaHuruf, warnaNilai } from '$lib/warna';
	import { unduhCSV, type Sel } from '$lib/ekspor';
	import type { Kelas } from '$lib/domain/types';
	import Download from '@lucide/svelte/icons/download';
	import Printer from '@lucide/svelte/icons/printer';

	let { kelas }: { kelas: Kelas } = $props();
	const r = $derived(hitungRekap(kelas));
	const kosong = $derived(nilaiKosong(kelas, r.komponen));
	const kunci = $derived(kelas.terkunci);

	const barisStat: [string, keyof Statistik][] = [
		['Min', 'min'],
		['Average', 'rata'],
		['Median', 'median'],
		['Max', 'max'],
		['Std. Dev', 'stdev']
	];

	function setAdjust(key: string, v: number | undefined) {
		appState.ubah((k) => {
			if (v === undefined || v === 0) delete k.rekap.adjust[key];
			else k.rekap.adjust[key] = v;
		});
	}

	function ekspor() {
		const header: Sel[] = ['No.', 'NIM', 'Nama', ...r.komponen.map((k) => k.nama), 'Nilai Akhir', 'Nilai Huruf'];
		const isi: Sel[][] = r.baris.map((b, i) => [i + 1, b.mahasiswa.nim, b.mahasiswa.nama, ...b.nilai, b.akhir, b.huruf]);
		const stat: Sel[][] = barisStat.map(([label, key]) => ['', '', label, ...r.statKomponen.map((s) => s[key]), r.statAkhir[key], '']);
		const adj: Sel[] = ['', '', 'Adjust', ...r.komponen.map((k) => kelas.rekap.adjust[k.id] ?? 0), kelas.rekap.adjust['akhir'] ?? 0, ''];
		const bobot: Sel[] = ['', '', 'Bobot (%)', ...r.bobot, r.total, ''];
		unduhCSV(`Rekap ${namaKelas(kelas)}`, [header, ...isi, ...stat, adj, bobot]);
	}
</script>

<Halaman judul="Rekap" keterangan="Nilai kosong dihitung 0. Baris Adjust menggeser nilai tiap komponen dan nilai akhir.">
	{#snippet aksi()}
		<Button variant="outline" onclick={ekspor} disabled={!r.baris.length}><Download /> Unduh CSV</Button>
		<Button variant="outline" onclick={() => window.print()}><Printer /> Cetak / PDF</Button>
	{/snippet}

	{#if r.komponen.length === 0}
		<p class="text-muted-foreground">
			Belum ada komponen yang ikut rekap. Atur di <a class="text-primary hover:underline" href="#/kelas/{kelas.id}/bobot">Bobot & batas nilai</a>.
		</p>
	{:else}
		<div class="mb-3 grid max-w-3xl gap-2 print:hidden">
			{#if !r.lengkap}
				<Alert.Root variant="destructive">
					<Alert.Title>Total bobot {formatNilai(r.total)}%, belum 100%</Alert.Title>
					<Alert.Description>
						Perbaiki bobot di <a class="underline" href="#/kelas/{kelas.id}/bobot">Bobot & batas nilai</a>. Nilai akhir di bawah belum final.
					</Alert.Description>
				</Alert.Root>
			{/if}
			{#if kosong.length}
				<Alert.Root>
					<Alert.Title>Ada nilai yang belum diisi (dihitung 0)</Alert.Title>
					<Alert.Description>
						<ul class="mt-1 list-none">
							{#each kosong.slice(0, 6) as k (k.label)}
								<li><span class="font-medium">{k.label}</span>: No. {k.no.slice(0, 20).join(', ')}{k.no.length > 20 ? ', …' : ''}</li>
							{/each}
							{#if kosong.length > 6}<li>dan {kosong.length - 6} kolom lain</li>{/if}
						</ul>
					</Alert.Description>
				</Alert.Root>
			{/if}
		</div>

		<h2 class="mb-2 hidden text-sm font-semibold print:block">Rekap nilai — {namaKelas(kelas)}</h2>
		<div class="inline-block max-w-full overflow-auto border bg-card print:overflow-visible">
			<table class="grid-table">
				<thead>
					<tr>
						<th class="num">No.</th>
						<th>NIM</th>
						<th class="min-w-56">Nama</th>
						{#each r.komponen as k, i (k.id)}
							<th class="num max-w-28 whitespace-normal!">
								{k.nama}<span class="text-muted-foreground block font-normal">{formatNilai(r.bobot[i])}%</span>
							</th>
						{/each}
						<th class="num">Nilai Akhir</th>
						<th class="text-center">Nilai Huruf</th>
					</tr>
				</thead>
				<tbody>
					{#each r.baris as b, i (b.mahasiswa.id)}
						<tr>
							<td class="num text-muted-foreground">{i + 1}</td>
							<td class="font-mono">{b.mahasiswa.nim}</td>
							<td>{b.mahasiswa.nama}</td>
							{#each b.nilai as v, j (j)}<td class="num">{formatNilai(v)}</td>{/each}
							<td class="num font-semibold">{formatNilai(b.akhir)}</td>
							<td class="text-center font-semibold" style={warnaHuruf(b.huruf)}>{b.huruf || '#N/A'}</td>
						</tr>
					{/each}
					{#each barisStat as [label, key] (key)}
						<tr class="stat">
							<td></td>
							<td></td>
							<td class="text-right">{label}</td>
							{#each r.statKomponen as s, j (j)}
								<td class="num" style={key === 'rata' ? warnaNilai(s.rata) : ''}>{s[key] === null ? '–' : formatNilai(s[key])}</td>
							{/each}
							<td class="num" style={key === 'rata' ? warnaNilai(r.statAkhir.rata) : ''}>{r.statAkhir[key] === null ? '–' : formatNilai(r.statAkhir[key])}</td>
							<td></td>
						</tr>
					{/each}
					<tr class="stat">
						<td></td>
						<td></td>
						<td class="text-right">Adjust</td>
						{#each r.komponen as k, j (k.id)}
							<td class="cell-input bg-[#fef9e7]!">
								<NilaiInput value={kelas.rekap.adjust[k.id] ?? 0} onsimpan={(v) => setAdjust(k.id, v)} baris={0} kolom="adj-{j}" min={-100} disabled={kunci} />
							</td>
						{/each}
						<td class="cell-input bg-[#fef9e7]!">
							<NilaiInput value={kelas.rekap.adjust['akhir'] ?? 0} onsimpan={(v) => setAdjust('akhir', v)} baris={0} kolom="adj-akhir" min={-100} disabled={kunci} />
						</td>
						<td></td>
					</tr>
				</tbody>
			</table>
		</div>
	{/if}
</Halaman>
