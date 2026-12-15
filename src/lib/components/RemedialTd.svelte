<script lang="ts">
	// Sel Remedial (input) dan Nilai Akhir (hasil) untuk satu mahasiswa.
	import NilaiInput from './NilaiInput.svelte';
	import { appState } from '$lib/store.svelte';
	import { formatNilai, nilaiKomponen } from '$lib/domain/nilai';
	import { warnaNilai } from '$lib/warna';
	import type { Kelas, Komponen } from '$lib/domain/types';
	import { tempelKolom } from '$lib/tempel';

	let { kelas, komponen, i }: { kelas: Kelas; komponen: Komponen; i: number } = $props();
	const m = $derived(kelas.mahasiswa[i]);
	const akhir = $derived(nilaiKomponen(komponen, m.id));

	function simpan(v: number | undefined) {
		const id = komponen.id;
		const mid = m.id;
		appState.ubah((k) => {
			const rem = k.komponen.find((x) => x.id === id)?.remedial;
			if (!rem) return;
			if (v === undefined) delete rem.nilai[mid];
			else rem.nilai[mid] = v;
		});
	}
</script>

{#if komponen.remedial}
	<td class="cell-input border-l-2">
		<NilaiInput
			value={komponen.remedial.nilai[m.id]}
			onsimpan={simpan}
			baris={i}
			kolom="remedial"
			disabled={kelas.terkunci}
			ontempel={(b, v) => tempelKolom(kelas, komponen.id, { jenis: 'remedial' }, b, v)}
		/>
	</td>
	<td class="num font-semibold" style={warnaNilai(akhir)}>{formatNilai(akhir)}</td>
{/if}
