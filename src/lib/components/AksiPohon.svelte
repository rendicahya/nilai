<script lang="ts" module>
	import { appState, type RingkasKelas } from '$lib/store.svelte';
	import type { Folder } from '$lib/domain/types';

	export type Item = { jenis: 'folder'; folder: Folder } | { jenis: 'kelas'; kelas: RingkasKelas };
	export type Aksi = { label: string; jalankan: () => void; bahaya?: boolean } | '-';

	/** Ringkasan isi folder, mis. "2 folder, 3 kelas" atau "kosong". */
	export function isiFolder(id: string) {
		const f = appState.folders.filter((x) => x.induk === id).length;
		const k = appState.daftar.filter((x) => x.folder === id).length;
		const bagian = [];
		if (f) bagian.push(`${f} folder`);
		if (k) bagian.push(`${k} kelas`);
		return bagian.join(', ') || 'kosong';
	}

	export function punyaIsi(id: string) {
		return appState.folders.some((x) => x.induk === id) || appState.daftar.some((x) => x.folder === id);
	}
</script>

<script lang="ts">
	// Aksi folder dan kelas (buat, ganti nama, pindahkan, hapus) beserta dialognya.
	// Dipakai bersama oleh daftar kelas di beranda dan pohon di sidebar halaman kelas.
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import * as Dialog from '$lib/components/ui/dialog';
	import PindahFolder from '$lib/components/PindahFolder.svelte';
	import PilihParalel from '$lib/components/PilihParalel.svelte';
	import { pesanGalat } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { kelasBaru, namaKelas, paralelBerikutnya, salinStruktur } from '$lib/domain/kelas';
	import { cekNamaFolder, folderSah, keturunan, labelJalur } from '$lib/domain/folder';
	import { tertutup } from '$lib/folderTertutup.svelte';
	import { konfirmasi } from '$lib/konfirmasi.svelte';
	import { toast } from 'svelte-sonner';

	let proses = $state(false);

	// --- Kelas baru ---
	// Folder tempat kelas/folder baru dibuat
	let indukBaru = $state<string | null>(null);
	let bukaBaru = $state(false);
	let nama = $state('');
	let paralel = $state('');
	let asalParalel = $state<RingkasKelas | null>(null);
	let salinDariAsal = $state(true);

	export function kelasBaruDi(induk: string | null) {
		indukBaru = induk;
		asalParalel = null;
		nama = '';
		paralel = '';
		bukaBaru = true;
	}

	// Kelas paralel baru: nama dan folder sama, huruf berikutnya yang belum dipakai
	function bukaParalel(k: RingkasKelas) {
		const folder = folderSah(appState.folders, k.folder);
		const saudara = appState.daftar.filter((x) => x.nama === k.nama && folderSah(appState.folders, x.folder) === folder);
		indukBaru = folder;
		asalParalel = k;
		nama = k.nama;
		paralel = paralelBerikutnya(saudara.map((x) => x.paralel)) ?? '';
		salinDariAsal = true;
		bukaBaru = true;
	}

	// Kelas lain di folder yang sama dengan nama dan huruf paralel yang sama
	const kembar = $derived.by(() => {
		const n = nama.trim().toLowerCase();
		if (!n) return null;
		return (
			appState.daftar.find(
				(x) =>
					x.nama.trim().toLowerCase() === n && (x.paralel ?? '') === paralel && folderSah(appState.folders, x.folder) === indukBaru
			) ?? null
		);
	});

	async function buat(e: Event) {
		e.preventDefault();
		const n = nama.trim();
		if (!n) return;
		proses = true;
		try {
			const p = paralel || null;
			const k =
				asalParalel && salinDariAsal
					? salinStruktur(await appState.ambil(asalParalel.id), { nama: n, paralel: p, pertahankanMahasiswa: false, pertahankanKunci: true })
					: kelasBaru(n, p);
			k.folder = indukBaru;
			await appState.tulis(k);
			bukaBaru = false;
			router.pergi(`/kelas/${k.id}/mahasiswa`);
		} catch (err) {
			toast.error(pesanGalat(err));
		} finally {
			proses = false;
		}
	}

	// --- Folder baru / ganti nama ---
	let dialogFolder = $state(false);
	let folderEdit = $state<Folder | null>(null);
	let namaFolder = $state('');
	const indukDialog = $derived(folderEdit ? folderSah(appState.folders, folderEdit.induk) : indukBaru);
	const galatFolder = $derived(namaFolder.trim() ? cekNamaFolder(appState.folders, namaFolder, indukDialog, folderEdit?.id) : null);

	export function folderBaruDi(induk: string | null) {
		indukBaru = induk;
		folderEdit = null;
		namaFolder = '';
		dialogFolder = true;
	}

	function gantiNama(f: Folder) {
		folderEdit = f;
		namaFolder = f.nama;
		dialogFolder = true;
	}

	async function simpanFolder(e: Event) {
		e.preventDefault();
		if (cekNamaFolder(appState.folders, namaFolder, indukDialog, folderEdit?.id)) return;
		proses = true;
		try {
			if (folderEdit) await appState.gantiNamaFolder(folderEdit.id, namaFolder);
			else {
				await appState.buatFolder(namaFolder, indukBaru);
				if (indukBaru) tertutup.delete(indukBaru);
			}
			dialogFolder = false;
		} catch (err) {
			toast.error(pesanGalat(err));
		} finally {
			proses = false;
		}
	}

	// --- Pindahkan ---
	let dipindah = $state<Item | null>(null);
	let bukaPindah = $state(false);

	function pindahkan(item: Item) {
		dipindah = item;
		bukaPindah = true;
	}

	export async function pindahKe(item: Item, tujuan: string | null) {
		try {
			if (item.jenis === 'folder') {
				if (folderSah(appState.folders, item.folder.induk) === tujuan) return;
				const galat = cekNamaFolder(appState.folders, item.folder.nama, tujuan, item.folder.id);
				if (galat) throw new Error(galat);
				await appState.pindahFolder(item.folder.id, tujuan);
			} else {
				if (folderSah(appState.folders, item.kelas.folder) === tujuan) return;
				await appState.pindahKelas(item.kelas.id, tujuan);
			}
			const n = item.jenis === 'folder' ? item.folder.nama : namaKelas(item.kelas);
			toast.success(`"${n}" dipindahkan ke ${tujuan ? labelJalur(appState.folders, tujuan) : 'Semua kelas'}.`);
		} catch (err) {
			toast.error(pesanGalat(err));
		}
	}

	// --- Hapus ---
	async function hapusFolder(f: Folder) {
		const nFolder = appState.folders.filter((x) => x.induk === f.id).length;
		const nKelas = appState.daftar.filter((x) => x.folder === f.id).length;
		const induk = folderSah(appState.folders, f.induk);
		const ke = induk ? `folder "${labelJalur(appState.folders, induk)}"` : 'tingkat teratas';
		const ok = await konfirmasi({
			judul: 'Hapus folder',
			pesan:
				nFolder || nKelas
					? `Folder "${f.nama}" dihapus. Isinya (${isiFolder(f.id)}) dipindahkan ke ${ke}; kelas tidak ikut terhapus.`
					: `Folder "${f.nama}" yang kosong akan dihapus.`,
			tombol: 'Hapus folder',
			bahaya: true
		});
		if (!ok) return;
		try {
			await appState.hapusFolder(f.id);
			toast.success(`Folder "${f.nama}" dihapus.`);
		} catch (err) {
			toast.error(pesanGalat(err));
		}
	}

	async function hapusKelas(k: RingkasKelas) {
		const n = namaKelas(k);
		const ok = await konfirmasi({
			judul: 'Hapus kelas',
			pesan: `Kelas "${n}" beserta seluruh nilainya akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.`,
			tombol: 'Hapus kelas',
			bahaya: true
		});
		if (!ok) return;
		try {
			// Kelas yang sedang dibuka: tinggalkan dulu halamannya supaya tidak tersimpan lagi
			if (appState.kelas?.id === k.id) {
				router.pergi('/');
				await appState.simpanSekarang();
			}
			await appState.hapus(k.id);
			toast.success(`Kelas "${n}" dihapus.`);
		} catch (err) {
			toast.error(pesanGalat(err));
		}
	}

	/** Isi menu sebuah baris; `awal` (mis. buka/tutup folder) ditaruh paling atas. */
	export function aksi(item: Item, awal: Aksi[] = []): Aksi[] {
		const daftar: Aksi[] = awal.length ? [...awal, '-'] : [];
		if (item.jenis === 'folder') {
			const f = item.folder;
			daftar.push(
				{ label: 'Kelas baru di sini', jalankan: () => kelasBaruDi(f.id) },
				{ label: 'Subfolder baru', jalankan: () => folderBaruDi(f.id) },
				'-',
				{ label: 'Ganti nama', jalankan: () => gantiNama(f) },
				{ label: 'Pindahkan ke…', jalankan: () => pindahkan(item) },
				'-',
				{ label: 'Hapus folder', bahaya: true, jalankan: () => hapusFolder(f) }
			);
		} else {
			const k = item.kelas;
			daftar.push(
				{ label: 'Kelas paralel baru', jalankan: () => bukaParalel(k) },
				'-',
				{ label: 'Pindahkan ke…', jalankan: () => pindahkan(item) },
				'-',
				{ label: 'Hapus kelas', bahaya: true, jalankan: () => hapusKelas(k) }
			);
		}
		return daftar;
	}
</script>

<Dialog.Root bind:open={bukaBaru}>
	<Dialog.Content>
		<form onsubmit={buat} class="grid gap-4">
			<Dialog.Header>
				<Dialog.Title>{asalParalel ? 'Kelas paralel baru' : 'Kelas baru'}</Dialog.Title>
				<Dialog.Description>
					{#if !asalParalel}Mis. "Pemrograman Web" dengan kelas paralel A.{/if}
					{#if indukBaru}Disimpan di folder <span class="text-foreground">{labelJalur(appState.folders, indukBaru)}</span>.{/if}
				</Dialog.Description>
			</Dialog.Header>
			<div class="flex gap-3">
				<div class="grid flex-1 gap-1.5">
					<Label for="nama-kelas">Nama kelas</Label>
					<Input id="nama-kelas" bind:value={nama} maxlength={200} autofocus={!asalParalel} />
				</div>
				<div class="grid gap-1.5">
					<Label for="paralel-kelas">Paralel</Label>
					<PilihParalel id="paralel-kelas" bind:value={paralel} />
				</div>
			</div>
			{#if kembar}
				<p class="text-muted-foreground -mt-2 text-xs">Kelas "{namaKelas(kembar)}" sudah ada di folder ini.</p>
			{/if}
			{#if asalParalel}
				<label class="flex items-center gap-2">
					<Checkbox bind:checked={salinDariAsal} /> Salin komponen, bobot, dan batas nilai dari {namaKelas(asalParalel)}
				</label>
			{/if}
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (bukaBaru = false)}>Batal</Button>
				<Button type="submit" disabled={proses || !nama.trim()}>Buat kelas</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={dialogFolder}>
	<Dialog.Content>
		<form onsubmit={simpanFolder} class="grid gap-4">
			<Dialog.Header>
				<Dialog.Title>{folderEdit ? 'Ganti nama folder' : 'Folder baru'}</Dialog.Title>
				<Dialog.Description>
					Mis. "Teknik Informatika" atau "2026/2027 Ganjil".
					{#if !folderEdit}
						Dibuat di <span class="text-foreground">{indukBaru ? labelJalur(appState.folders, indukBaru) : 'tingkat teratas'}</span>.
					{/if}
				</Dialog.Description>
			</Dialog.Header>
			<div class="grid gap-1.5">
				<Label for="nama-folder">Nama folder</Label>
				<Input id="nama-folder" bind:value={namaFolder} maxlength={200} autofocus aria-invalid={!!galatFolder} />
				{#if galatFolder}<p class="text-destructive text-xs">{galatFolder}</p>{/if}
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (dialogFolder = false)}>Batal</Button>
				<Button type="submit" disabled={proses || !namaFolder.trim() || !!galatFolder}>
					{folderEdit ? 'Simpan' : 'Buat folder'}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

{#if dipindah}
	{@const item = dipindah}
	<PindahFolder
		bind:open={bukaPindah}
		nama={item.jenis === 'folder' ? item.folder.nama : namaKelas(item.kelas)}
		folders={appState.folders}
		asal={folderSah(appState.folders, item.jenis === 'folder' ? item.folder.induk : item.kelas.folder)}
		larang={item.jenis === 'folder' ? keturunan(appState.folders, item.folder.id) : new Set()}
		onpilih={(tujuan) => pindahKe(item, tujuan)}
	/>
{/if}
