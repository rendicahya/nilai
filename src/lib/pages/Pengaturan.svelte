<script lang="ts">
	import Halaman from '$lib/components/Halaman.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { appState, pesanGalat } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { konfirmasi } from '$lib/konfirmasi.svelte';
	import { namaKelas, paralelBerikutnya, salinStruktur } from '$lib/domain/kelas';
	import { folderSah } from '$lib/domain/folder';
	import PilihParalel from '$lib/components/PilihParalel.svelte';
	import AsistenPraktikum from '$lib/components/AsistenPraktikum.svelte';
	import { untrack } from 'svelte';
	import type { Kelas } from '$lib/domain/types';
	import { toast } from 'svelte-sonner';

	let { kelas }: { kelas: Kelas } = $props();

	let nama = $state('');
	let paralel = $state('');
	$effect(() => {
		nama = kelas.nama;
		paralel = kelas.paralel ?? '';
	});
	const namaBerubah = $derived(nama.trim() !== kelas.nama || paralel !== (kelas.paralel ?? ''));

	let namaSalin = $state('');
	let paralelSalin = $state('');
	// Isian awal salinan: nama sama dengan huruf paralel berikutnya di folder yang sama
	// (sekali per kelas, supaya isian tidak tertimpa saat kelas tersimpan otomatis)
	$effect(() => {
		void kelas.id;
		untrack(() => {
			namaSalin = kelas.nama;
			const folder = folderSah(appState.folders, kelas.folder);
			const dipakai = appState.daftar
				.filter((x) => x.nama === kelas.nama && folderSah(appState.folders, x.folder) === folder)
				.map((x) => x.paralel);
			paralelSalin = paralelBerikutnya([...dipakai, kelas.paralel]) ?? '';
		});
	});
	let pertahankanMahasiswa = $state(false);
	let pertahankanKunci = $state(true);
	let proses = $state(false);
	const adaPG = $derived(kelas.komponen.some((k) => k.jenis === 'pg'));

	function simpanNama(e: Event) {
		e.preventDefault();
		const n = nama.trim();
		if (!n || !namaBerubah) return;
		appState.ubah((k) => {
			k.nama = n;
			k.paralel = paralel || null;
		}, true);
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
			const baru = salinStruktur($state.snapshot(kelas) as Kelas, { nama: n, paralel: paralelSalin || null, pertahankanMahasiswa, pertahankanKunci });
			await appState.tulis(baru);
			toast.success(`Kelas "${namaKelas(baru)}" dibuat.`);
			router.pergi(`/kelas/${baru.id}/mahasiswa`);
		} catch (err) {
			toast.error(pesanGalat(err));
		} finally {
			proses = false;
		}
	}

	async function hapus() {
		const ok = await konfirmasi({ judul: 'Hapus kelas', pesan: `Kelas "${namaKelas(kelas)}" beserta seluruh nilainya akan dihapus permanen.`, tombol: 'Hapus kelas', bahaya: true });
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
	<div class="grid max-w-2xl gap-4">
		<form onsubmit={simpanNama} class="panel grid gap-3 p-5">
			<div>
				<h2 class="judul-bagian">Nama kelas</h2>
				<p class="text-muted-foreground mt-0.5 text-[13px]">Nama dan huruf kelas paralel yang tampil di daftar kelas.</p>
			</div>
			<div class="grid grid-cols-[1fr_auto_auto] items-center gap-x-2 gap-y-1.5">
				<Label for="nama-kelas">Nama kelas</Label>
				<Label for="paralel-kelas">Paralel</Label>
				<span></span>
				<Input id="nama-kelas" bind:value={nama} maxlength={200} />
				<PilihParalel id="paralel-kelas" bind:value={paralel} />
				<Button type="submit" variant="outline" disabled={!nama.trim() || !namaBerubah}>Simpan</Button>
			</div>
		</form>

		<section class="panel grid gap-3 p-5">
			<div>
			<h2 class="judul-bagian">Kunci nilai</h2>
			<p class="text-muted-foreground mt-0.5 text-[13px]">
				{kelas.terkunci
					? 'Nilai kelas ini sedang dikunci. Semua perubahan ditolak sampai kunci dibuka.'
					: 'Kunci nilai setelah final agar tidak berubah tanpa sengaja.'}
			</p>
			</div>
			<div>
				{#if kelas.terkunci}
					<Button variant="outline" onclick={() => kunci(false)}>Buka kunci nilai</Button>
				{:else}
					<Button variant="outline" onclick={() => kunci(true)}>Kunci nilai</Button>
				{/if}
			</div>
		</section>

		<AsistenPraktikum />

		<form onsubmit={salin} class="panel grid gap-3 p-5">
			<div>
			<h2 class="judul-bagian">Salin struktur ke kelas baru</h2>
			<p class="text-muted-foreground mt-0.5 text-[13px]">
				Komponen nilai, bobot, batas nilai huruf, serta pilihan dan urutan rekap ikut tersalin. Semua isian nilai, jawaban, nilai
				remedial, centang tugas, dan adjust dikosongkan.
			</p>
			</div>
			<div class="grid grid-cols-[1fr_auto] gap-x-2 gap-y-1.5">
				<Label for="nama-salin">Nama kelas baru</Label>
				<Label for="paralel-salin">Paralel</Label>
				<Input id="nama-salin" bind:value={namaSalin} maxlength={200} placeholder="Pemrograman Web" />
				<PilihParalel id="paralel-salin" bind:value={paralelSalin} />
			</div>
			<label class="flex items-center gap-2"><Checkbox bind:checked={pertahankanMahasiswa} /> Pertahankan daftar mahasiswa</label>
			{#if adaPG}
				<label class="flex items-center gap-2"><Checkbox bind:checked={pertahankanKunci} /> Pertahankan kunci jawaban pilihan ganda</label>
			{/if}
			<div><Button type="submit" disabled={proses || !namaSalin.trim()}>Buat salinan</Button></div>
		</form>

		<section class="panel border-destructive/30 flex flex-wrap items-center justify-between gap-3 p-5">
			<div>
				<h2 class="judul-bagian text-destructive">Hapus kelas</h2>
				<p class="text-muted-foreground mt-0.5 text-[13px]">Menghapus kelas beserta seluruh nilainya. Tidak bisa dibatalkan.</p>
			</div>
			<Button variant="destructive" onclick={hapus}>Hapus kelas</Button>
		</section>
	</div>
</Halaman>
