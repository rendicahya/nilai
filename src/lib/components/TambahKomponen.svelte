<script lang="ts">
	import * as Dialog from '$lib/components/ui/dialog';
	import * as RadioGroup from '$lib/components/ui/radio-group';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { appState } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import {
		cekNamaKomponen,
		cekNamaSub,
		komponenBiasa,
		komponenPG,
		komponenTugas,
		parseDaftar,
		parseNamaTugas
	} from '$lib/domain/kelas';
	import { MAKS_SUB } from '$lib/domain/nilai';
	import type { Kelas, Komponen } from '$lib/domain/types';

	let {
		kelas,
		open = $bindable(false),
		praktikum = false
	}: { kelas: Kelas; open: boolean; /** Komponen praktikum (bisa diisi asisten) */ praktikum?: boolean } = $props();

	let jenis = $state<'biasa' | 'tugas' | 'pg'>('biasa');
	let nama = $state('');
	let sub = $state('');
	let tugas = $state('5');
	let jumlahSoal = $state('40');
	let kode = $state('A,B');
	let galat = $state('');

	$effect(() => {
		if (open) {
			nama = '';
			sub = '';
			galat = '';
		}
	});

	function buat(e: Event) {
		e.preventDefault();
		const n = nama.trim();
		let err = cekNamaKomponen(kelas, n);
		let k: Komponen | null = null;
		if (!err && jenis === 'biasa') {
			const s = parseDaftar(sub);
			err = s.length ? cekNamaSub(s, []) : null;
			if (!err) k = komponenBiasa(n, s);
		} else if (!err && jenis === 'tugas') {
			const t = parseNamaTugas(tugas, 1);
			err = t ? cekNamaSub(t, []) : `Jumlah tugas harus 1–${MAKS_SUB}.`;
			if (!err && t) k = komponenTugas(n, t);
		} else if (!err && jenis === 'pg') {
			const js = Number(jumlahSoal.trim());
			const kd = parseDaftar(kode);
			if (!Number.isInteger(js) || js <= 0) err = 'Jumlah soal harus berupa angka bulat positif.';
			else if (js > 200) err = 'Jumlah soal terlalu banyak (maks 200).';
			else if (!kd.length) err = 'Kode soal tidak boleh kosong.';
			else if (new Set(kd).size !== kd.length) err = 'Terdapat kode soal yang sama. Setiap kode soal harus unik.';
			else k = komponenPG(n, js, kd);
		}
		if (err || !k) {
			galat = err ?? '';
			return;
		}
		const baru = k;
		if (praktikum) baru.praktikum = true;
		appState.ubah((kl) => kl.komponen.push(baru));
		open = false;
		router.pergi(`${appState.akar}/komponen/${baru.id}`);
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
		<form onsubmit={buat} class="grid gap-4">
			<Dialog.Header>
				<Dialog.Title>{praktikum ? 'Tambah komponen praktikum' : 'Tambah komponen nilai'}</Dialog.Title>
				{#if praktikum && appState.peran === 'dosen'}
					<Dialog.Description>Komponen praktikum bisa dilihat dan diisi oleh asisten praktikum kelas ini.</Dialog.Description>
				{/if}
			</Dialog.Header>

			<RadioGroup.Root bind:value={jenis} class="grid gap-2">
				<label class="flex items-start gap-2">
					<RadioGroup.Item value="biasa" class="mt-0.5" />
					<span><span class="font-medium">Nilai biasa</span><br /><span class="text-muted-foreground">Diisi manual 0–100, bisa terdiri dari beberapa subkomponen.</span></span>
				</label>
				<label class="flex items-start gap-2">
					<RadioGroup.Item value="tugas" class="mt-0.5" />
					<span><span class="font-medium">Komponen tugas</span><br /><span class="text-muted-foreground">Kotak centang dikumpulkan/tidak per tugas, nilai dihitung otomatis.</span></span>
				</label>
				<label class="flex items-start gap-2">
					<RadioGroup.Item value="pg" class="mt-0.5" />
					<span><span class="font-medium">Ujian pilihan ganda</span><br /><span class="text-muted-foreground">Kunci per kode soal, nilai = benar × 100 / jumlah soal.</span></span>
				</label>
			</RadioGroup.Root>

			<div class="grid gap-1.5">
				<Label for="nama-komp">Nama komponen</Label>
				<Input id="nama-komp" bind:value={nama} maxlength={100} placeholder={jenis === 'pg' ? 'UAS' : jenis === 'tugas' ? 'Tugas' : 'UTS'} />
				<p class="text-muted-foreground text-xs">Nama berawalan <code class="font-mono">#</code> tidak ikut rekap kecuali dicentang.</p>
			</div>

			{#if jenis === 'biasa'}
				<div class="grid gap-1.5">
					<Label for="sub">Subkomponen (opsional)</Label>
					<Input id="sub" bind:value={sub} placeholder="Kuis 1, Kuis 2, Kuis 3" />
					<p class="text-muted-foreground text-xs">Pisahkan dengan koma. Kosongkan untuk satu kolom nilai saja.</p>
				</div>
			{:else if jenis === 'tugas'}
				<div class="grid gap-1.5">
					<Label for="tugas">Jumlah tugas atau nama tugas</Label>
					<Input id="tugas" bind:value={tugas} />
					<p class="text-muted-foreground text-xs">"5" menjadi Tugas 1–5, atau tulis nama dipisah koma. Semua tugas awalnya tercentang.</p>
				</div>
			{:else}
				<div class="grid grid-cols-2 gap-3">
					<div class="grid gap-1.5">
						<Label for="soal">Jumlah soal</Label>
						<Input id="soal" bind:value={jumlahSoal} inputmode="numeric" />
					</div>
					<div class="grid gap-1.5">
						<Label for="kode">Kode soal</Label>
						<Input id="kode" bind:value={kode} placeholder="A,B,C" />
					</div>
				</div>
			{/if}

			{#if galat}<p class="text-destructive text-xs">{galat}</p>{/if}

			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (open = false)}>Batal</Button>
				<Button type="submit" disabled={!nama.trim()}>Tambah</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
