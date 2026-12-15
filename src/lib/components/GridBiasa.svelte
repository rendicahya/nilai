<script lang="ts">
	import NilaiInput from './NilaiInput.svelte';
	import RemedialTd from './RemedialTd.svelte';
	import { Button } from '$lib/components/ui/button';
	import { appState } from '$lib/store.svelte';
	import { konfirmasi } from '$lib/konfirmasi.svelte';
	import { cekNamaSub, hapusSub, judulNilai } from '$lib/domain/kelas';
	import { formatNilai, nilaiAwal } from '$lib/domain/nilai';
	import { warnaNilai } from '$lib/warna';
	import { tempelKolom, type TujuanKolom } from '$lib/tempel';
	import type { Kelas, KomponenBiasa } from '$lib/domain/types';
	import { toast } from 'svelte-sonner';
	import X from '@lucide/svelte/icons/x';

	let { kelas, komponen }: { kelas: Kelas; komponen: KomponenBiasa } = $props();
	const kunci = $derived(kelas.terkunci);

	function simpan(tujuan: TujuanKolom, mid: string, v: number | undefined) {
		const id = komponen.id;
		appState.ubah((k) => {
			const kb = k.komponen.find((x) => x.id === id);
			if (kb?.jenis !== 'biasa') return;
			const peta = tujuan.jenis === 'sub' ? (kb.nilaiSub[tujuan.subId] ??= {}) : kb.nilai;
			if (v === undefined) delete peta[mid];
			else peta[mid] = v;
		});
	}

	function gantiNamaSub(subId: string, el: HTMLInputElement) {
		const baru = el.value.trim();
		const lama = komponen.sub.find((s) => s.id === subId)!;
		if (baru === lama.nama) return;
		const err = cekNamaSub([baru], komponen.sub.filter((s) => s.id !== subId).map((s) => s.nama));
		if (err) {
			toast.error(err);
			el.value = lama.nama;
			return;
		}
		const id = komponen.id;
		appState.ubah((k) => {
			const kb = k.komponen.find((x) => x.id === id);
			if (kb?.jenis === 'biasa') kb.sub.find((s) => s.id === subId)!.nama = baru;
		});
	}

	async function buangSub(subId: string, nama: string) {
		const ok = await konfirmasi({
			judul: 'Hapus subkomponen',
			pesan: `Subkomponen "${nama}" beserta nilainya akan dihapus. Nilai komponen dihitung ulang dari subkomponen yang tersisa.`,
			tombol: 'Hapus',
			bahaya: true
		});
		if (!ok) return;
		const id = komponen.id;
		appState.ubah((k) => {
			const kb = k.komponen.find((x) => x.id === id);
			if (kb?.jenis === 'biasa') hapusSub(kb, subId);
		});
	}
</script>

<div class="inline-block max-w-full overflow-auto border bg-card">
	<table class="grid-table">
		<thead>
			<tr>
				<th class="num">No.</th>
				<th>NIM</th>
				<th class="min-w-56">Nama</th>
				{#each komponen.sub as s (s.id)}
					<th class="p-0!">
						<div class="flex items-center">
							<input
								class="h-7 w-24 min-w-0 flex-1 bg-transparent px-2 text-right font-medium outline-none focus:ring-2 focus:ring-ring focus:ring-inset"
								value={s.nama}
								title="Klik untuk mengganti nama"
								disabled={kunci}
								onchange={(e) => gantiNamaSub(s.id, e.currentTarget)}
							/>
							{#if !kunci}
								<Button variant="ghost" size="icon-xs" title="Hapus subkomponen" onclick={() => buangSub(s.id, s.nama)}><X /></Button>
							{/if}
						</div>
					</th>
				{/each}
				<th class="num">{judulNilai(komponen)}</th>
				{#if komponen.remedial}
					<th class="num border-l-2">Remedial</th>
					<th class="num">Nilai Akhir</th>
				{/if}
			</tr>
		</thead>
		<tbody>
			{#each kelas.mahasiswa as m, i (m.id)}
				<tr>
					<td class="num text-muted-foreground">{i + 1}</td>
					<td class="font-mono">{m.nim}</td>
					<td>{m.nama}</td>
					{#each komponen.sub as s (s.id)}
						<td class="cell-input">
							<NilaiInput
								value={komponen.nilaiSub[s.id]?.[m.id]}
								onsimpan={(v) => simpan({ jenis: 'sub', subId: s.id }, m.id, v)}
								ontempel={(b, v) => tempelKolom(kelas, komponen.id, { jenis: 'sub', subId: s.id }, b, v)}
								baris={i}
								kolom={s.id}
								disabled={kunci}
							/>
						</td>
					{/each}
					{#if komponen.sub.length}
						{@const v = nilaiAwal(komponen, m.id)}
						<td class="num font-semibold" style={warnaNilai(v)}>{formatNilai(v)}</td>
					{:else}
						<td class="cell-input" style={warnaNilai(komponen.nilai[m.id])}>
							<NilaiInput
								value={komponen.nilai[m.id]}
								onsimpan={(v) => simpan({ jenis: 'nilai' }, m.id, v)}
								ontempel={(b, v) => tempelKolom(kelas, komponen.id, { jenis: 'nilai' }, b, v)}
								baris={i}
								kolom="nilai"
								disabled={kunci}
							/>
						</td>
					{/if}
					<RemedialTd {kelas} {komponen} {i} />
				</tr>
			{/each}
		</tbody>
	</table>
</div>
<p class="text-muted-foreground mt-2 text-xs">
	Enter atau ↓ pindah ke baris berikutnya. Tempel satu kolom dari Excel ke sel pertama untuk mengisi banyak baris sekaligus.
	Titik dan koma sama-sama dibaca sebagai desimal.
</p>
