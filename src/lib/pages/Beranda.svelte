<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import AksiPohon, { isiFolder as isi, type Aksi, type Item } from '$lib/components/AksiPohon.svelte';
	import MenuKonteks from '$lib/components/MenuKonteks.svelte';
	import { appState, type RingkasKelas } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { bandingKelas, namaKelas } from '$lib/domain/kelas';
	import {
		folderSah,
		jalurFolder,
		keturunan,
		labelJalur,
		ratakanPohon,
		subfolder,
		bandingNama,
		type BarisPohon
	} from '$lib/domain/folder';
	import { tertutup, simpanTertutup, alihkanFolder } from '$lib/folderTertutup.svelte';
	import type { Folder } from '$lib/domain/types';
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
	import FlaskConical from '@lucide/svelte/icons/flask-conical';

	const tgl = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

	// Dialog dan aksi folder/kelas (dipakai juga oleh pohon di halaman kelas)
	let ap = $state<AksiPohon>();
	const bukaKelasBaru = (induk: string | null) => ap?.kelasBaruDi(induk);
	const folderBaru = (induk: string | null) => ap?.folderBaruDi(induk);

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

	// Folder yang isinya disembunyikan di pohon; dipakai bersama sidebar kelas
	$effect(simpanTertutup);
	const alihkan = alihkanFolder;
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
		if (item) void ap?.pindahKe(item, tujuan);
	}

	function selesaiSeret() {
		diseret = null;
		sasaran = undefined;
	}

	// --- Menu klik kanan: buka/tutup folder dan buka kelas di atas aksi yang sama dengan menu "…" ---
	function aksiKonteks(item: Item): Aksi[] {
		const awal: Aksi[] = [];
		if (item.jenis === 'folder') {
			const f = item.folder;
			if (hasilCari) awal.push({ label: 'Tampilkan di pohon', jalankan: () => tampilkan(f) });
			else if (appState.folders.some((x) => x.induk === f.id) || appState.daftar.some((x) => x.folder === f.id)) {
				awal.push({
					label: tertutup.has(f.id) ? 'Buka folder' : 'Tutup folder',
					jalankan: () => {
						appState.folderDipilih = f.id;
						alihkan(f.id);
					}
				});
			}
		} else {
			const k = item.kelas;
			awal.push(
				{ label: 'Buka', jalankan: () => router.pergi(`/kelas/${k.id}/mahasiswa`) },
				{ label: 'Buka di tab baru', jalankan: () => window.open(`#/kelas/${k.id}/mahasiswa`, '_blank') }
			);
		}
		return ap?.aksi(item, awal) ?? [];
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
			{#each ap?.aksi(item) ?? [] as a, i (i)}
				{#if a === '-'}
					<DropdownMenu.Separator />
				{:else}
					<DropdownMenu.Item variant={a.bahaya ? 'destructive' : 'default'} onclick={a.jalankan}>{a.label}</DropdownMenu.Item>
				{/if}
			{/each}
		</DropdownMenu.Content>
	</DropdownMenu.Root>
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
							<MenuKonteks judul={f.nama} aksi={() => aksiKonteks({ jenis: 'folder', folder: f })} children={barisFolder} />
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
							<MenuKonteks judul={namaKelas(k)} aksi={() => aksiKonteks({ jenis: 'kelas', kelas: k })} children={barisKelas} />
						{/if}
					{/each}
				</tbody>
			</table>
		</div>
	<p class="text-muted-foreground mt-3 text-xs">
		Kelas dan folder baru dibuat di folder yang disorot. Seret baris ke folder untuk memindahkan; klik kanan untuk menu lainnya.
	</p>

	{#if appState.daftarAsisten.length}
		<h2 class="judul-bagian mt-8 mb-2">Praktikum yang Anda asisteni</h2>
		<div class="overflow-x-auto panel">
			<table class="grid-table daftar">
				<thead>
					<tr>
						<th class="w-full">Kelas</th>
						<th>Dosen</th>
						<th>Terakhir diubah</th>
					</tr>
				</thead>
				<tbody>
					{#each [...appState.daftarAsisten].sort(bandingKelas) as u (u.pid)}
						<tr>
							<td>
								<a class="hover:text-primary inline-flex min-w-0 items-center gap-2 font-medium" href="#/praktikum/{u.pid}/mahasiswa">
									<FlaskConical class="text-muted-foreground size-4 shrink-0" />
									{namaKelas(u)}
								</a>
								{#if u.terkunci}
									<span class="bg-muted text-muted-foreground ml-1.5 inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[11px]" title="Nilai dikunci dosen">
										<Lock class="size-3" /> Terkunci
									</span>
								{/if}
							</td>
							<td class="whitespace-nowrap">{u.namaDosen}</td>
							<td class="text-muted-foreground whitespace-nowrap">{u.diubah ? tgl.format(u.diubah) : ''}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>

<AksiPohon bind:this={ap} />
