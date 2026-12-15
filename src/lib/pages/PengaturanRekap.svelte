<script lang="ts">
	import Halaman from '$lib/components/Halaman.svelte';
	import NilaiInput from '$lib/components/NilaiInput.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { appState } from '$lib/store.svelte';
	import { konfirmasi } from '$lib/konfirmasi.svelte';
	import { GRADE_DATA, bobotLengkap, formatNilai, hurufTurun, kandidatRekap } from '$lib/domain/nilai';
	import type { Kelas } from '$lib/domain/types';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';

	let { kelas }: { kelas: Kelas } = $props();
	const kunci = $derived(kelas.terkunci);
	const kandidat = $derived(kandidatRekap(kelas));
	const total = $derived(kandidat.filter((x) => x.dicentang).reduce((s, x) => s + (kelas.rekap.bobot[x.komponen.id] ?? 0), 0));
	const batasUrut = $derived([...kelas.rekap.batasNilai].map((b, i) => ({ ...b, i })).sort((a, b) => b.min - a.min));

	/** Menyimpan urutan dan centang seperti setRekapConfig. */
	function simpanPilihan(urutan: string[], dicentang: Set<string>) {
		appState.ubah((k) => {
			k.rekap.urutan = urutan;
			k.rekap.dikecualikan = urutan.filter((id) => !dicentang.has(id));
		});
	}

	function geser(i: number, arah: number) {
		const j = i + arah;
		if (j < 0 || j >= kandidat.length) return;
		const urutan = kandidat.map((x) => x.komponen.id);
		[urutan[i], urutan[j]] = [urutan[j], urutan[i]];
		simpanPilihan(urutan, new Set(kandidat.filter((x) => x.dicentang).map((x) => x.komponen.id)));
	}

	function centang(id: string, v: boolean) {
		const set = new Set(kandidat.filter((x) => x.dicentang).map((x) => x.komponen.id));
		if (v) set.add(id);
		else set.delete(id);
		simpanPilihan(kandidat.map((x) => x.komponen.id), set);
	}

	function setBobot(id: string, v: number | undefined) {
		appState.ubah((k) => {
			if (v === undefined) delete k.rekap.bobot[id];
			else k.rekap.bobot[id] = v;
		});
	}

	function setMin(i: number, el: HTMLInputElement) {
		const n = Number(el.value.replace(',', '.'));
		if (!Number.isFinite(n) || n < 0 || n > 100) {
			el.value = String(kelas.rekap.batasNilai[i].min);
			return;
		}
		appState.ubah((k) => {
			k.rekap.batasNilai[i].min = n;
			// Max = Min huruf di atasnya (kolom Max di sheet Nilai)
			const urut = [...k.rekap.batasNilai].sort((a, b) => a.min - b.min);
			urut.forEach((b, j) => (b.max = j < urut.length - 1 ? urut[j + 1].min : 100));
		});
	}

	async function resetBatas() {
		const ok = await konfirmasi({ judul: 'Kembalikan batas nilai', pesan: 'Batas nilai huruf dikembalikan ke bawaan (A ≥ 80, B+ ≥ 75, … E < 44).', tombol: 'Kembalikan' });
		if (ok) appState.ubah((k) => (k.rekap.batasNilai = GRADE_DATA.map((b) => ({ ...b }))));
	}
</script>

<Halaman judul="Bobot & batas nilai" keterangan="Nilai akhir = Σ(nilai komponen × bobot) / 100 + adjust, dibatasi 0–100.">
	<div class="flex flex-wrap items-start gap-6">
		<section>
			<h2 class="mb-1.5 text-sm font-medium">Komponen dan bobot</h2>
			<div class="border bg-card">
				<table class="grid-table">
					<thead>
						<tr>
							<th class="w-8"></th>
							<th class="num">No.</th>
							<th class="min-w-56">Komponen</th>
							<th class="num w-24">Bobot (%)</th>
							<th class="w-14"></th>
						</tr>
					</thead>
					<tbody>
						{#each kandidat as { komponen: k, dicentang }, i (k.id)}
							<tr class={dicentang ? '' : 'text-muted-foreground'}>
								<td class="text-center">
									<Checkbox checked={dicentang} disabled={kunci} aria-label="Ikut rekap: {k.nama}" onCheckedChange={(c) => centang(k.id, c === true)} />
								</td>
								<td class="num">{i + 1}</td>
								<td>{k.nama}</td>
								<td class="cell-input">
									{#if dicentang}
										<NilaiInput value={kelas.rekap.bobot[k.id]} onsimpan={(v) => setBobot(k.id, v)} baris={i} kolom="bobot" disabled={kunci} />
									{/if}
								</td>
								<td class="p-0! whitespace-nowrap">
									<Button variant="ghost" size="icon-xs" title="Naik" disabled={kunci || i === 0} onclick={() => geser(i, -1)}><ArrowUp /></Button>
									<Button variant="ghost" size="icon-xs" title="Turun" disabled={kunci || i === kandidat.length - 1} onclick={() => geser(i, 1)}><ArrowDown /></Button>
								</td>
							</tr>
						{:else}
							<tr><td colspan="5" class="text-muted-foreground px-4 py-6 text-center">Belum ada komponen nilai.</td></tr>
						{/each}
						<tr class="stat">
							<td></td>
							<td></td>
							<td>Total</td>
							<td class="num {bobotLengkap(total) ? 'bg-[#1e8c45]! text-white' : 'bg-destructive! text-white'}">{formatNilai(total)}%</td>
							<td></td>
						</tr>
					</tbody>
				</table>
			</div>
			<p class="text-muted-foreground mt-1.5 max-w-md text-xs">
				Centang menentukan komponen yang ikut rekap, panah mengatur urutan kolom. Komponen baru ikut otomatis, kecuali namanya
				berawalan #. Total bobot harus 100.
			</p>
		</section>

		<section>
			<div class="mb-1.5 flex items-center justify-between gap-4">
				<h2 class="text-sm font-medium">Batas nilai huruf</h2>
				<Button variant="ghost" size="sm" disabled={kunci} onclick={resetBatas}>Kembalikan bawaan</Button>
			</div>
			<div class="border bg-card">
				<table class="grid-table">
					<thead>
						<tr><th class="num w-20">Min</th><th class="num w-20">Max</th><th class="w-20">Nilai</th></tr>
					</thead>
					<tbody>
						{#each batasUrut as b (b.huruf)}
							<tr>
								<td class="cell-input">
									<input value={String(b.min).replace('.', ',')} disabled={kunci} onchange={(e) => setMin(b.i, e.currentTarget)} />
								</td>
								<td class="num text-muted-foreground">{formatNilai(b.max)}</td>
								<td class="font-medium">{b.huruf}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="text-muted-foreground mt-1.5 max-w-xs text-xs">Huruf diambil dari Min terbesar yang ≤ nilai akhir.</p>

			<h2 class="mt-5 mb-1.5 text-sm font-medium">Batas lulus</h2>
			<label class="flex items-center gap-2">
				<span class="text-muted-foreground">Nilai huruf terendah yang lulus</span>
				<select
					class="border-input h-7 rounded-md border bg-card px-2"
					value={kelas.rekap.batasLulus}
					disabled={kunci}
					onchange={(e) => appState.ubah((k) => (k.rekap.batasLulus = e.currentTarget.value))}
				>
					{#each hurufTurun(kelas.rekap.batasNilai) as h (h)}<option value={h}>{h}</option>{/each}
				</select>
			</label>
		</section>
	</div>
</Halaman>
