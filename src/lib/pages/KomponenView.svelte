<script lang="ts">
	import Halaman from '$lib/components/Halaman.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Dialog from '$lib/components/ui/dialog';
	import * as RadioGroup from '$lib/components/ui/radio-group';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import GridBiasa from '$lib/components/GridBiasa.svelte';
	import GridTugas from '$lib/components/GridTugas.svelte';
	import GridPG from '$lib/components/GridPG.svelte';
	import { appState } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { konfirmasi } from '$lib/konfirmasi.svelte';
	import {
		cekNamaKomponen,
		cekNamaSub,
		gantiNamaKomponen,
		hapusKomponen,
		pasangRemedial,
		parseDaftar,
		parseNamaTugas,
		tambahSub,
		idBaru
	} from '$lib/domain/kelas';
	import { MAKS_SUB, MODE_REMEDIAL } from '$lib/domain/nilai';
	import type { Kelas, Komponen, ModeRemedial } from '$lib/domain/types';
	import { toast } from 'svelte-sonner';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	let { kelas, komponen }: { kelas: Kelas; komponen: Komponen } = $props();
	const kunci = $derived(kelas.terkunci);

	const keterangan = $derived.by(() => {
		const k = komponen;
		const rem = k.remedial ? ` Remedial: ${MODE_REMEDIAL[k.remedial.mode]}.` : '';
		if (k.jenis === 'biasa')
			return (k.sub.length
				? `Nilai = rata-rata ${k.sub.length} subkomponen; subkomponen kosong dihitung 0.`
				: 'Satu kolom nilai, rentang 0–100.') + rem;
		if (k.jenis === 'tugas')
			return `Nilai = rata-rata tugas; dikumpulkan = ${k.ya}, tidak = ${k.tidak}.` + rem;
		return `${k.jumlahSoal} soal, kode ${k.kode.join(', ')}. Nilai = benar × 100 / ${k.jumlahSoal}.` + rem;
	});

	// ---- Dialog sederhana: satu isian teks ----
	type Mode = 'nama' | 'sub' | 'tugas' | 'nilaiTugas' | 'remedial' | null;
	let dialog = $state<Mode>(null);
	let isian = $state('');
	let isian2 = $state('');
	let modeRem = $state<ModeRemedial>('terbaik');
	let galat = $state('');

	const perluPindahan = $derived(komponen.jenis === 'biasa' && komponen.sub.length === 0 && Object.keys(komponen.nilai).length > 0);

	function bukaDialog(m: Mode) {
		galat = '';
		isian = '';
		isian2 = '';
		if (m === 'nama') isian = komponen.nama;
		if (m === 'tugas' && komponen.jenis === 'tugas') isian = '1';
		if (m === 'nilaiTugas' && komponen.jenis === 'tugas') {
			isian = String(komponen.ya);
			isian2 = String(komponen.tidak);
		}
		if (m === 'sub' && perluPindahan) isian2 = 'Bagian 1';
		if (m === 'remedial') modeRem = komponen.remedial?.mode ?? 'terbaik';
		dialog = m;
	}

	function simpanDialog(e: Event) {
		e.preventDefault();
		const id = komponen.id;
		const cari = (k: Kelas) => k.komponen.find((x) => x.id === id)!;
		if (dialog === 'nama') {
			const n = isian.trim();
			const err = cekNamaKomponen(kelas, n, id);
			if (err) return void (galat = err);
			appState.ubah((k) => gantiNamaKomponen(k, id, n));
		} else if (dialog === 'sub' && komponen.jenis === 'biasa') {
			const s = parseDaftar(isian);
			const pindah = perluPindahan ? isian2.trim() : undefined;
			const sudah = komponen.sub.map((x) => x.nama);
			const err = cekNamaSub(pindah !== undefined ? [pindah, ...s] : s, sudah);
			if (err) return void (galat = err);
			appState.ubah((k) => tambahSub(cari(k) as typeof komponen, s, pindah));
		} else if (dialog === 'tugas' && komponen.jenis === 'tugas') {
			const t = parseNamaTugas(isian, komponen.tugas.length + 1);
			const err = t ? cekNamaSub(t, komponen.tugas.map((x) => x.nama)) : `Jumlah tugas harus 1–${MAKS_SUB}.`;
			if (err || !t) return void (galat = err ?? '');
			appState.ubah((k) => {
				const kt = cari(k);
				if (kt.jenis === 'tugas') kt.tugas.push(...t.map((nama) => ({ id: idBaru(), nama })));
			});
		} else if (dialog === 'nilaiTugas') {
			const ya = Number(isian.replace(',', '.'));
			const tidak = Number(isian2.replace(',', '.'));
			if (![ya, tidak].every((v) => Number.isFinite(v) && v >= 0 && v <= 100)) return void (galat = 'Nilai harus angka 0–100.');
			appState.ubah((k) => {
				const kt = cari(k);
				if (kt.jenis === 'tugas') Object.assign(kt, { ya, tidak });
			});
		} else if (dialog === 'remedial') {
			appState.ubah((k) => pasangRemedial(cari(k), modeRem));
			toast.success(`Remedial: nilai akhir memakai ${MODE_REMEDIAL[modeRem]}.`);
		}
		dialog = null;
	}

	async function hapusRem() {
		const ok = await konfirmasi({
			judul: 'Hapus kolom remedial',
			pesan: `Kolom Remedial dan Nilai Akhir di "${komponen.nama}" beserta nilai remedialnya akan dihapus.`,
			tombol: 'Hapus remedial',
			bahaya: true
		});
		if (!ok) return;
		const id = komponen.id;
		appState.ubah((k) => (k.komponen.find((x) => x.id === id)!.remedial = null));
		dialog = null;
	}

	async function hapus() {
		const ok = await konfirmasi({
			judul: 'Hapus komponen',
			pesan: `Komponen "${komponen.nama}" beserta semua nilainya akan dihapus permanen.`,
			tombol: 'Hapus komponen',
			bahaya: true
		});
		if (!ok) return;
		const id = komponen.id;
		appState.ubah((k) => hapusKomponen(k, id));
		router.pergi(`${appState.akar}/mahasiswa`);
	}

	function geser(arah: number) {
		// Hanya bertukar dengan komponen milik dosen (komponen praktikum diurutkan menurut waktu dibuat)
		const i = kelas.komponen.findIndex((x) => x.id === komponen.id);
		let j = i + arah;
		while (j >= 0 && j < kelas.komponen.length && kelas.komponen[j].praktikum) j += arah;
		if (j < 0 || j >= kelas.komponen.length) return;
		appState.ubah((k) => {
			const [x] = k.komponen.splice(i, 1);
			k.komponen.splice(j, 0, x);
		});
	}

	const judulDialog = { nama: 'Ganti nama komponen', sub: 'Tambah subkomponen', tugas: 'Tambah tugas', nilaiTugas: 'Atur nilai dikumpulkan/tidak', remedial: 'Remedial' };
</script>

<Halaman judul={komponen.nama} {keterangan}>
	{#snippet aksi()}
		{#if komponen.jenis === 'biasa'}
			<Button variant="outline" disabled={kunci} onclick={() => bukaDialog('sub')}>Tambah subkomponen</Button>
		{:else if komponen.jenis === 'tugas'}
			<Button variant="outline" disabled={kunci} onclick={() => bukaDialog('tugas')}>Tambah tugas</Button>
			<Button variant="outline" disabled={kunci} onclick={() => bukaDialog('nilaiTugas')}>Atur nilai</Button>
		{/if}
		<Button variant="outline" disabled={kunci} onclick={() => bukaDialog('remedial')}>Remedial</Button>
		<DropdownMenu.Root>
			<DropdownMenu.Trigger disabled={kunci}>
				{#snippet child({ props })}
					<Button variant="outline" {...props}>Lainnya <ChevronDown /></Button>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content align="end">
				<DropdownMenu.Item onclick={() => bukaDialog('nama')}>Ganti nama</DropdownMenu.Item>
				{#if !komponen.praktikum}
					<DropdownMenu.Item onclick={() => geser(-1)}>Pindah ke atas</DropdownMenu.Item>
					<DropdownMenu.Item onclick={() => geser(1)}>Pindah ke bawah</DropdownMenu.Item>
				{/if}
				<DropdownMenu.Separator />
				<DropdownMenu.Item variant="destructive" onclick={hapus}>Hapus komponen</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	{/snippet}

	{#if kelas.mahasiswa.length === 0}
		<p class="text-muted-foreground">
			{#if appState.peran === 'asisten'}
				Belum ada mahasiswa. Daftar mahasiswa diisi oleh dosen pengampu.
			{:else}
				Belum ada mahasiswa. Isi dulu <a class="text-primary hover:underline" href="#{appState.akar}/mahasiswa">daftar mahasiswa</a>.
			{/if}
		</p>
	{:else if komponen.jenis === 'biasa'}
		<GridBiasa {kelas} {komponen} />
	{:else if komponen.jenis === 'tugas'}
		<GridTugas {kelas} {komponen} />
	{:else}
		<GridPG {kelas} {komponen} />
	{/if}
</Halaman>

<Dialog.Root open={dialog !== null} onOpenChange={(o) => !o && (dialog = null)}>
	<Dialog.Content class="sm:max-w-md">
		<form onsubmit={simpanDialog} class="grid gap-4">
			<Dialog.Header>
				<Dialog.Title>{dialog ? judulDialog[dialog] : ''}</Dialog.Title>
			</Dialog.Header>

			{#if dialog === 'nama'}
				<div class="grid gap-1.5">
					<Label for="d-nama">Nama baru</Label>
					<Input id="d-nama" bind:value={isian} maxlength={100} />
					<p class="text-muted-foreground text-xs">Menambah atau membuang awalan # mengembalikan centang rekap ke aturan bawaan.</p>
				</div>
			{:else if dialog === 'sub'}
				{#if perluPindahan}
					<div class="grid gap-1.5">
						<Label for="d-pindah">Nama untuk nilai yang sudah diisi</Label>
						<Input id="d-pindah" bind:value={isian2} />
						<p class="text-muted-foreground text-xs">Kolom Nilai sudah berisi; nilainya dipindah menjadi subkomponen pertama.</p>
					</div>
				{/if}
				<div class="grid gap-1.5">
					<Label for="d-sub">Subkomponen baru</Label>
					<Input id="d-sub" bind:value={isian} placeholder="Kuis 2, Kuis 3" />
					<p class="text-muted-foreground text-xs">Pisahkan dengan koma. Nilai = jumlah nilai subkomponen / banyak subkomponen.</p>
				</div>
			{:else if dialog === 'tugas'}
				<div class="grid gap-1.5">
					<Label for="d-tugas">Jumlah tugas baru atau nama tugas</Label>
					<Input id="d-tugas" bind:value={isian} />
					<p class="text-muted-foreground text-xs">Tugas baru langsung tercentang untuk semua mahasiswa. Centang yang sudah ada tidak berubah.</p>
				</div>
			{:else if dialog === 'nilaiTugas'}
				<div class="grid grid-cols-2 gap-3">
					<div class="grid gap-1.5">
						<Label for="d-ya">Dikumpulkan</Label>
						<Input id="d-ya" bind:value={isian} inputmode="decimal" />
					</div>
					<div class="grid gap-1.5">
						<Label for="d-tidak">Tidak dikumpulkan</Label>
						<Input id="d-tidak" bind:value={isian2} inputmode="decimal" />
					</div>
				</div>
			{:else if dialog === 'remedial'}
				<p class="text-muted-foreground">
					Kolom Remedial dan Nilai Akhir ditambahkan. Mahasiswa yang nilai remedialnya kosong tetap memakai nilai awal.
					Rekap memakai Nilai Akhir.
				</p>
				<RadioGroup.Root bind:value={modeRem} class="grid gap-2">
					<label class="flex items-center gap-2"><RadioGroup.Item value="terbaik" /> Nilai terbaik dari nilai awal dan remedial</label>
					<label class="flex items-center gap-2"><RadioGroup.Item value="rata" /> Rata-rata nilai awal dan remedial</label>
				</RadioGroup.Root>
			{/if}

			{#if galat}<p class="text-destructive text-xs">{galat}</p>{/if}

			<Dialog.Footer>
				{#if dialog === 'remedial' && komponen.remedial}
					<Button type="button" variant="destructive" class="mr-auto" onclick={hapusRem}>Hapus remedial</Button>
				{/if}
				<Button type="button" variant="outline" onclick={() => (dialog = null)}>Batal</Button>
				<Button type="submit">Simpan</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
