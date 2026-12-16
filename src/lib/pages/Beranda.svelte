<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Dialog from '$lib/components/ui/dialog';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import * as ContextMenu from '$lib/components/ui/context-menu';
	import type { Snippet } from 'svelte';
	import PindahFolder from '$lib/components/PindahFolder.svelte';
	import { appState, pesanGalat, type RingkasKelas } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { bandingKelas, kelasBaru, namaKelas, paralelBerikutnya, salinStruktur } from '$lib/domain/kelas';
	import PilihParalel from '$lib/components/PilihParalel.svelte';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import {
		cekNamaFolder,
		folderSah,
		jalurFolder,
		keturunan,
		labelJalur,
		ratakanPohon,
		subfolder,
		bandingNama,
		type BarisPohon
	} from '$lib/domain/folder';
	import { SvelteSet } from 'svelte/reactivity';
	import type { Folder } from '$lib/domain/types';
	import { konfirmasi } from '$lib/konfirmasi.svelte';
	import { toast } from 'svelte-sonner';
	import Plus from '@lucide/svelte/icons/plus';
	import FolderPlus from '@lucide/svelte/icons/folder-plus';
	import FolderIcon from '@lucide/svelte/icons/folder';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import FolderOpen from '@lucide/svelte/icons/folder-open';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Search from '@lucide/svelte/icons/search';
	import Lock from '@lucide/svelte/icons/lock';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';

	const tgl = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

	// Folder yang disorot; id tak dikenal (mis. sudah dihapus) dianggap tidak ada yang disorot
	const dipilih = $derived(folderSah(appState.folders, appState.folderDipilih));
	const jalur = $derived(jalurFolder(appState.folders, dipilih));
	const adaSubfolder = $derived(subfolder(appState.folders, null).length > 0);

	// Kelas paralel (A, B, …) berdampingan: urut nama lalu huruf paralel
	const urutKelas = $derived([...appState.daftar].sort(bandingKelas));

	let cari = $state('');
	const hasilCari = $derived.by(() => {
		const q = cari.trim().toLowerCase();
		if (!q) return null;
		return {
			folder: appState.folders.filter((f) => f.nama.toLowerCase().includes(q)).sort((a, b) => bandingNama(a.nama, b.nama)),
			kelas: urutKelas.filter((k) => namaKelas(k).toLowerCase().includes(q))
		};
	});

	// Folder yang isinya disembunyikan di pohon; disimpan di peramban ini saja
	const KUNCI_TERTUTUP = 'nilai.folderTertutup';
	const tertutup = new SvelteSet<string>(muatTertutup());
	function muatTertutup(): string[] {
		try {
			const v = JSON.parse(localStorage.getItem(KUNCI_TERTUTUP) ?? '[]');
			return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
		} catch {
			return [];
		}
	}
	$effect(() => {
		try {
			localStorage.setItem(KUNCI_TERTUTUP, JSON.stringify([...tertutup]));
		} catch {
			// penyimpanan peramban tidak tersedia; abaikan
		}
	});
	function alihkan(id: string) {
		if (tertutup.has(id)) tertutup.delete(id);
		else tertutup.add(id);
	}
	function tutupSemua() {
		for (const f of appState.folders) tertutup.add(f.id);
	}
	// Klik folder di pohon: sorot, lalu buka/tutup isinya
	function klikFolder(f: Folder, punyaIsi: boolean) {
		appState.folderDipilih = f.id;
		if (punyaIsi) alihkan(f.id);
	}
	// Dari hasil pencarian: kosongkan pencarian, sorot folder itu, dan buka pohon sampai ke isinya
	function tampilkan(f: Folder) {
		for (const x of jalurFolder(appState.folders, f.id)) tertutup.delete(x.id);
		appState.folderDipilih = f.id;
		cari = '';
	}
	// Datang dari tautan folder di bilah atas: buka pohon sampai folder yang disorot (sekali, setelah folder dimuat)
	let perluBuka = true;
	$effect(() => {
		if (!perluBuka) return;
		const id = appState.folderDipilih;
		if (!id) {
			perluBuka = false;
			return;
		}
		const path = jalurFolder(appState.folders, id);
		if (path.length) {
			for (const x of path) tertutup.delete(x.id);
			perluBuka = false;
		}
	});

	const baris = $derived<BarisPohon<RingkasKelas>[]>(
		hasilCari
			? [
					...hasilCari.folder.map((folder) => ({ jenis: 'folder' as const, folder, tingkat: 0, punyaIsi: false })),
					...hasilCari.kelas.map((kelas) => ({ jenis: 'kelas' as const, kelas, tingkat: 0 }))
				]
			: ratakanPohon(appState.folders, urutKelas, null, tertutup)
	);

	function isi(id: string) {
		const f = appState.folders.filter((x) => x.induk === id).length;
		const k = appState.daftar.filter((x) => x.folder === id).length;
		const bagian = [];
		if (f) bagian.push(`${f} folder`);
		if (k) bagian.push(`${k} kelas`);
		return bagian.join(', ') || 'kosong';
	}

	// --- Kelas baru ---
	// Folder tempat kelas/folder baru dibuat: folder yang disorot, atau folder dari menu baris
	let indukBaru = $state<string | null>(null);

	function bukaKelasBaru(induk: string | null) {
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

	let bukaBaru = $state(false);
	let nama = $state('');
	let paralel = $state('');
	let asalParalel = $state<RingkasKelas | null>(null);
	let salinDariAsal = $state(true);
	let proses = $state(false);

	// Kelas lain di folder yang sama dengan nama dan huruf paralel yang sama
	const kembar = $derived.by(() => {
		const n = nama.trim().toLowerCase();
		if (!n) return null;
		return (
			appState.daftar.find(
				(x) =>
					x.nama.trim().toLowerCase() === n &&
					(x.paralel ?? '') === paralel &&
					folderSah(appState.folders, x.folder) === indukBaru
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
	const galatFolder = $derived(
		namaFolder.trim() ? cekNamaFolder(appState.folders, namaFolder, indukDialog, folderEdit?.id) : null
	);

	function folderBaru(induk: string | null) {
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
	type Item = { jenis: 'folder'; folder: Folder } | { jenis: 'kelas'; kelas: RingkasKelas };
	let dipindah = $state<Item | null>(null);
	let bukaPindah = $state(false);

	function pindahkan(item: Item) {
		dipindah = item;
		bukaPindah = true;
	}

	async function pindahKe(item: Item, tujuan: string | null) {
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

	// --- Seret dan lepas ---
	let diseret = $state<Item | null>(null);
	let sasaran = $state<string | null | undefined>(undefined);

	function bolehLepas(tujuan: string | null) {
		if (!diseret) return false;
		if (diseret.jenis === 'kelas') return folderSah(appState.folders, diseret.kelas.folder) !== tujuan;
		if (folderSah(appState.folders, diseret.folder.induk) === tujuan) return false;
		return tujuan === null || !keturunan(appState.folders, diseret.folder.id).has(tujuan);
	}

	function seret(e: DragEvent, item: Item) {
		diseret = item;
		e.dataTransfer?.setData('text/plain', item.jenis === 'folder' ? item.folder.nama : namaKelas(item.kelas));
		if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
	}

	function lewat(e: DragEvent, tujuan: string | null) {
		if (!bolehLepas(tujuan)) return;
		e.preventDefault();
		sasaran = tujuan;
	}

	function lepas(e: DragEvent, tujuan: string | null) {
		e.preventDefault();
		const item = diseret;
		selesaiSeret();
		if (item) void pindahKe(item, tujuan);
	}

	function selesaiSeret() {
		diseret = null;
		sasaran = undefined;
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
					? `Folder "${f.nama}" dihapus. Isinya (${isi(f.id)}) dipindahkan ke ${ke}; kelas tidak ikut terhapus.`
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

	// --- Menu baris ("…" dan klik kanan) ---
	type Aksi = { label: string; jalankan: () => void; bahaya?: boolean } | '-';

	function aksi(item: Item, konteks: boolean): Aksi[] {
		const daftar: Aksi[] = [];
		if (item.jenis === 'folder') {
			const f = item.folder;
			if (konteks) {
				if (hasilCari) daftar.push({ label: 'Tampilkan di pohon', jalankan: () => tampilkan(f) });
				else if (punyaIsi(f.id)) {
					daftar.push({
						label: tertutup.has(f.id) ? 'Buka folder' : 'Tutup folder',
						jalankan: () => {
							appState.folderDipilih = f.id;
							alihkan(f.id);
						}
					});
				}
				if (daftar.length) daftar.push('-');
			}
			daftar.push(
				{ label: 'Kelas baru di sini', jalankan: () => bukaKelasBaru(f.id) },
				{ label: 'Subfolder baru', jalankan: () => folderBaru(f.id) },
				'-',
				{ label: 'Ganti nama', jalankan: () => gantiNama(f) }
			);
		} else {
			const k = item.kelas;
			if (konteks) {
				daftar.push(
					{ label: 'Buka', jalankan: () => router.pergi(`/kelas/${k.id}/mahasiswa`) },
					{ label: 'Buka di tab baru', jalankan: () => window.open(`#/kelas/${k.id}/mahasiswa`, '_blank') },
					'-'
				);
			}
			daftar.push({ label: 'Kelas paralel baru', jalankan: () => bukaParalel(k) }, '-');
		}
		daftar.push({ label: 'Pindahkan ke…', jalankan: () => pindahkan(item) }, '-');
		if (item.jenis === 'folder') {
			const f = item.folder;
			daftar.push({ label: 'Hapus folder', bahaya: true, jalankan: () => hapusFolder(f) });
		} else {
			const k = item.kelas;
			daftar.push({ label: 'Hapus kelas', bahaya: true, jalankan: () => hapus(k.id, namaKelas(k)) });
		}
		return daftar;
	}

	function punyaIsi(id: string) {
		return appState.folders.some((x) => x.induk === id) || appState.daftar.some((x) => x.folder === id);
	}

	async function hapus(id: string, n: string) {
		const ok = await konfirmasi({
			judul: 'Hapus kelas',
			pesan: `Kelas "${n}" beserta seluruh nilainya akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.`,
			tombol: 'Hapus kelas',
			bahaya: true
		});
		if (!ok) return;
		try {
			await appState.hapus(id);
			toast.success(`Kelas "${n}" dihapus.`);
		} catch (err) {
			toast.error(pesanGalat(err));
		}
	}
</script>

{#snippet menu(item: Item)}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button variant="ghost" size="icon-sm" class="text-muted-foreground" title="Lainnya" {...props}><Ellipsis /></Button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end">
			{#each aksi(item, false) as a, i (i)}
				{#if a === '-'}
					<DropdownMenu.Separator />
				{:else}
					<DropdownMenu.Item variant={a.bahaya ? 'destructive' : 'default'} onclick={a.jalankan}>{a.label}</DropdownMenu.Item>
				{/if}
			{/each}
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/snippet}

<!-- Menu klik kanan pada baris: isi sama dengan menu "…", ditambah buka/tutup folder dan buka kelas -->
{#snippet menuKonteks(item: Item, baris: Snippet<[Record<string, unknown>]>)}
	<ContextMenu.Root>
		<ContextMenu.Trigger>
			{#snippet child({ props })}
				{@render baris(props)}
			{/snippet}
		</ContextMenu.Trigger>
		<ContextMenu.Content class="min-w-44">
			<ContextMenu.Label class="text-muted-foreground max-w-64 truncate">
				{item.jenis === 'folder' ? item.folder.nama : namaKelas(item.kelas)}
			</ContextMenu.Label>
			<ContextMenu.Separator />
			{#each aksi(item, true) as a, i (i)}
				{#if a === '-'}
					<ContextMenu.Separator />
				{:else}
					<ContextMenu.Item variant={a.bahaya ? 'destructive' : 'default'} onclick={a.jalankan}>{a.label}</ContextMenu.Item>
				{/if}
			{/each}
		</ContextMenu.Content>
	</ContextMenu.Root>
{/snippet}

{#snippet remah(id: string | null, label: string, aktif: boolean)}
	<button
		type="button"
		title={id ? undefined : 'Hapus sorotan; kelas dan folder baru dibuat di tingkat teratas'}
		onclick={() => (appState.folderDipilih = id)}
		class="rounded-sm px-1 py-0.5 {aktif ? 'text-foreground font-medium' : 'text-muted-foreground hover:text-foreground'} {sasaran === id
			? 'bg-primary/15 outline-primary outline-1'
			: ''}"
		ondragover={(e) => lewat(e, id)}
		ondragleave={() => (sasaran = undefined)}
		ondrop={(e) => lepas(e, id)}>{label}</button
	>
{/snippet}

<div class="bg-card border-b">
	<div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-4">
		<div class="min-w-0">
			<h1 class="text-lg font-semibold tracking-tight">Daftar kelas</h1>
			<nav aria-label="Folder yang disorot" class="-mx-1 mt-0.5 flex flex-wrap items-center gap-0.5 text-[13px]">
				{@render remah(null, 'Semua kelas', !dipilih)}
				{#each jalur as f (f.id)}
					<ChevronRight class="text-muted-foreground/60 size-3.5 shrink-0" />
					{@render remah(f.id, f.nama, f.id === dipilih)}
				{/each}
			</nav>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<div class="relative">
				<Search class="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
				<Input class="w-60 pl-8" placeholder="Cari folder atau kelas" bind:value={cari} />
			</div>
			<Button variant="outline" onclick={() => folderBaru(dipilih)}><FolderPlus /> Folder baru</Button>
			<Button onclick={() => bukaKelasBaru(dipilih)}><Plus /> Kelas baru</Button>
		</div>
	</div>
</div>

<div class="mx-auto max-w-6xl px-6 py-5">
	<div class="overflow-x-auto panel">
			<table class="grid-table daftar">
				<thead>
					<tr>
						<th class="w-full">
							<div class="flex items-center justify-between gap-2">
								<span>Nama</span>
								{#if !hasilCari && adaSubfolder}
									<span class="flex gap-2 text-xs font-normal">
										<button type="button" class="text-muted-foreground hover:text-foreground" onclick={() => tertutup.clear()}>Buka semua</button>
										<button type="button" class="text-muted-foreground hover:text-foreground" onclick={tutupSemua}>Tutup semua</button>
									</span>
								{/if}
							</div>
						</th>
						<th class="num">Mahasiswa</th>
						<th class="num">Komponen</th>
						<th>Terakhir diubah</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{#if appState.memuatDaftar && appState.daftar.length === 0 && appState.folders.length === 0}
						<tr><td colspan="5" class="text-muted-foreground py-10! text-center"><LoaderCircle class="mr-1.5 inline size-4 animate-spin align-[-3px]" />Memuat…</td></tr>
					{:else if baris.length === 0}
						<tr>
							<td colspan="5" class="text-muted-foreground py-12! text-center whitespace-normal">
								{#if hasilCari}
									Tidak ada folder atau kelas yang cocok dengan "{cari.trim()}".
								{:else}
									<div class="mx-auto flex max-w-sm flex-col items-center gap-2">
											<span class="bg-muted grid size-10 place-items-center rounded-full"><BookOpen class="size-5" /></span>
											<p class="text-foreground font-medium">Belum ada kelas</p>
											<p>Buat kelas pertama, atau buat folder dulu untuk mengelompokkan kelas per prodi atau tahun akademik.</p>
											<div class="mt-2 flex gap-2">
												<Button variant="outline" onclick={() => folderBaru(dipilih)}><FolderPlus /> Folder baru</Button>
												<Button onclick={() => bukaKelasBaru(dipilih)}><Plus /> Kelas baru</Button>
											</div>
										</div>
								{/if}
							</td>
						</tr>
					{/if}
					{#each baris as b (b.jenis === 'folder' ? `f:${b.folder.id}` : `k:${b.kelas.id}`)}
						{#if b.jenis === 'folder'}
							{@const f = b.folder}
							{@const terbuka = !hasilCari && b.punyaIsi && !tertutup.has(f.id)}
							{#snippet barisFolder(props: Record<string, unknown>)}
							<tr
								{...props}
								draggable="true"
								ondragstart={(e) => seret(e, { jenis: 'folder', folder: f })}
								ondragend={selesaiSeret}
								ondragover={(e) => lewat(e, f.id)}
								ondragleave={() => (sasaran = undefined)}
								ondrop={(e) => lepas(e, f.id)}
								class={sasaran === f.id
									? 'bg-primary/10 outline-primary outline-1 -outline-offset-1'
									: !hasilCari && f.id === dipilih
										? 'bg-accent'
										: ''}
								aria-selected={!hasilCari && f.id === dipilih}
							>
								<td>
									<div class="flex items-center gap-1" style="padding-left: {b.tingkat * 1.25}rem">
										{#if !hasilCari && b.punyaIsi}
											<button
												type="button"
												class="text-muted-foreground hover:text-foreground hover:bg-muted -my-1 grid size-5 shrink-0 place-items-center rounded-sm"
												title={terbuka ? 'Tutup folder' : 'Buka folder'}
												aria-expanded={terbuka}
												onclick={() => alihkan(f.id)}
											>
												{#if terbuka}<ChevronDown class="size-3.5" />{:else}<ChevronRight class="size-3.5" />{/if}
											</button>
										{:else if !hasilCari}
											<span class="size-5 shrink-0"></span>
										{/if}
										<button
											type="button"
											class="hover:text-primary inline-flex min-w-0 items-center gap-2 text-left font-medium"
											title={hasilCari ? 'Tampilkan di pohon' : undefined}
											aria-expanded={!hasilCari && b.punyaIsi ? terbuka : undefined}
											onclick={() => (hasilCari ? tampilkan(f) : klikFolder(f, b.punyaIsi))}
										>
											{#if terbuka}
												<FolderOpen class="size-4 shrink-0 {f.id === dipilih && !hasilCari ? 'text-primary' : 'text-muted-foreground'}" />
											{:else}
												<FolderIcon class="size-4 shrink-0 {f.id === dipilih && !hasilCari ? 'text-primary' : 'text-muted-foreground'}" />
											{/if}
											{f.nama}
										</button>
										{#if hasilCari || !terbuka}
											<span class="text-muted-foreground ml-1.5 text-xs whitespace-nowrap">
												{#if hasilCari && f.induk}{labelJalur(appState.folders, f.induk)} ·{/if}
												{isi(f.id)}
											</span>
										{/if}
									</div>
								</td>
								<td class="num"></td>
								<td class="num"></td>
								<td></td>
								<td class="w-8 p-0!">{@render menu({ jenis: 'folder', folder: f })}</td>
							</tr>
							{/snippet}
							{@render menuKonteks({ jenis: 'folder', folder: f }, barisFolder)}
						{:else}
							{@const k = b.kelas}
							{#snippet barisKelas(props: Record<string, unknown>)}
							<tr {...props} draggable="true" ondragstart={(e) => seret(e, { jenis: 'kelas', kelas: k })} ondragend={selesaiSeret}>
								<td>
									<div class="flex items-center gap-1" style="padding-left: {b.tingkat * 1.25}rem">
										{#if !hasilCari && adaSubfolder}<span class="size-5 shrink-0"></span>{/if}
										<a class="hover:text-primary inline-flex min-w-0 items-center gap-2 font-medium" href="#/kelas/{k.id}/mahasiswa">
												<BookOpen class="text-muted-foreground size-4 shrink-0" />
												{namaKelas(k)}
											</a>
										{#if k.terkunci}
												<span class="bg-muted text-muted-foreground ml-1.5 inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[11px]" title="Nilai dikunci">
													<Lock class="size-3" /> Terkunci
												</span>
											{/if}
										{#if hasilCari && folderSah(appState.folders, k.folder)}
											<span class="text-muted-foreground ml-1 text-xs">{labelJalur(appState.folders, k.folder)}</span>
										{/if}
									</div>
								</td>
								<td class="num">{k.jumlahMahasiswa}</td>
								<td class="num">{k.jumlahKomponen}</td>
								<td class="text-muted-foreground whitespace-nowrap">{k.diubah ? tgl.format(k.diubah) : ''}</td>
								<td class="w-8 p-0!">{@render menu({ jenis: 'kelas', kelas: k })}</td>
							</tr>
							{/snippet}
							{@render menuKonteks({ jenis: 'kelas', kelas: k }, barisKelas)}
						{/if}
					{/each}
				</tbody>
			</table>
		</div>
	<p class="text-muted-foreground mt-3 text-xs">
		Kelas dan folder baru dibuat di folder yang disorot. Seret baris ke folder untuk memindahkan; klik kanan untuk menu lainnya.
	</p>
</div>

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
