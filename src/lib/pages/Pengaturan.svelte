<script lang="ts">
	import Halaman from '$lib/components/Halaman.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { Separator } from '$lib/components/ui/separator';
	import { appState, pesanGalat } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { konfirmasi } from '$lib/konfirmasi.svelte';
	import { salinStruktur } from '$lib/domain/kelas';
	import type { Kelas } from '$lib/domain/types';
	import { toast } from 'svelte-sonner';

	let { kelas }: { kelas: Kelas } = $props();

	let nama = $state('');
	$effect(() => {
		nama = kelas.nama;
	});

	let namaSalin = $state('');
	let pertahankanMahasiswa = $state(false);
	let pertahankanKunci = $state(true);
	let proses = $state(false);
	const adaPG = $derived(kelas.komponen.some((k) => k.jenis === 'pg'));

	function simpanNama(e: Event) {
		e.preventDefault();
		const n = nama.trim();
		if (!n || n === kelas.nama) return;
		appState.ubah((k) => (k.nama = n), true);
		toast.success('Nama kelas diganti.');
	}

	async function kunci(v: boolean) {
		const ok = await konfirmasi(
			v
				? { judul: 'Kunci nilai', pesan: 'Setelah dikunci, nilai, daftar mahasiswa, komponen, dan bobot tidak bisa diubah sampai kuncinya dibuka. Rekap, unduhan, dan salin kelas tetap bisa dipakai.', tombol: 'Kunci nilai' }
				: { judul: 'Buka kunci nilai', pesan: 'Nilai kelas ini bisa diubah lagi.', tombol: 'Buka kunci' }
		);
		if (ok) appState.ubah((k) => (k.terkunci = v), true);
	}

	async function salin(e: Event) {
		e.preventDefault();
		const n = namaSalin.trim();
		if (!n) return;
		proses = true;
		try {
			await appState.simpanSekarang();
			const baru = salinStruktur($state.snapshot(kelas) as Kelas, { nama: n, pertahankanMahasiswa, pertahankanKunci });
			await appState.tulis(baru);
			toast.success(`Kelas "${n}" dibuat.`);
			namaSalin = '';
			router.pergi(`/kelas/${baru.id}/mahasiswa`);
		} catch (err) {
			toast.error(pesanGalat(err));
		} finally {
			proses = false;
		}
	}

	async function hapus() {
		const ok = await konfirmasi({ judul: 'Hapus kelas', pesan: `Kelas "${kelas.nama}" beserta seluruh nilainya akan dihapus permanen.`, tombol: 'Hapus kelas', bahaya: true });
		if (!ok) return;
		try {
			await appState.hapus(kelas.id);
			router.pergi('/');
		} catch (err) {
			toast.error(pesanGalat(err));
		}
	}
</script>

<Halaman judul="Pengaturan kelas">
	<div class="grid max-w-xl gap-6">
		<form onsubmit={simpanNama} class="grid gap-1.5">
			<Label for="nama-kelas">Nama kelas</Label>
			<div class="flex gap-2">
				<Input id="nama-kelas" bind:value={nama} maxlength={200} />
				<Button type="submit" variant="outline" disabled={!nama.trim() || nama.trim() === kelas.nama}>Simpan</Button>
			</div>
		</form>

		<Separator />

		<section class="grid gap-2">
			<h2 class="text-sm font-medium">Kunci nilai</h2>
			<p class="text-muted-foreground">
				{kelas.terkunci
					? 'Nilai kelas ini sedang dikunci. Semua perubahan ditolak sampai kunci dibuka.'
					: 'Kunci nilai setelah final agar tidak berubah tanpa sengaja.'}
			</p>
			<div>
				{#if kelas.terkunci}
					<Button variant="outline" onclick={() => kunci(false)}>Buka kunci nilai</Button>
				{:else}
					<Button variant="outline" onclick={() => kunci(true)}>Kunci nilai</Button>
				{/if}
			</div>
		</section>

		<Separator />

		<form onsubmit={salin} class="grid gap-2">
			<h2 class="text-sm font-medium">Salin struktur ke kelas baru</h2>
			<p class="text-muted-foreground">
				Komponen nilai, bobot, batas nilai huruf, serta pilihan dan urutan rekap ikut tersalin. Semua isian nilai, jawaban, nilai
				remedial, centang tugas, dan adjust dikosongkan.
			</p>
			<Label for="nama-salin" class="mt-1">Nama kelas baru</Label>
			<Input id="nama-salin" bind:value={namaSalin} maxlength={200} placeholder="Pemrograman Web B — Ganjil 2026/2027" />
			<label class="flex items-center gap-2"><Checkbox bind:checked={pertahankanMahasiswa} /> Pertahankan daftar mahasiswa</label>
			{#if adaPG}
				<label class="flex items-center gap-2"><Checkbox bind:checked={pertahankanKunci} /> Pertahankan kunci jawaban pilihan ganda</label>
			{/if}
			<div><Button type="submit" disabled={proses || !namaSalin.trim()}>Buat salinan</Button></div>
		</form>

		<Separator />

		<section class="grid gap-2">
			<h2 class="text-sm font-medium">Hapus kelas</h2>
			<p class="text-muted-foreground">Menghapus kelas beserta seluruh nilainya. Tidak bisa dibatalkan.</p>
			<div><Button variant="destructive" onclick={hapus}>Hapus kelas</Button></div>
		</section>
	</div>
</Halaman>
