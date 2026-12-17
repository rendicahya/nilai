<script lang="ts">
	// Pohon folder dan kelas di sidebar halaman kelas. Kelas yang sedang dibuka disorot;
	// menu kelas itu (Mahasiswa, Komponen nilai, dst.) ada di kolom terpisah.
	// Klik kanan pada baris membuka menu yang sama dengan di daftar kelas.
	import { untrack } from 'svelte';
	import { appState } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { bandingKelas, namaKelas } from '$lib/domain/kelas';
	import { jalurFolder, ratakanPohon } from '$lib/domain/folder';
	import { tertutup, simpanTertutup, alihkanFolder } from '$lib/folderTertutup.svelte';
	import AksiPohon, { type Aksi, type Item } from '$lib/components/AksiPohon.svelte';
	import MenuKonteks from '$lib/components/MenuKonteks.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import FolderIcon from '@lucide/svelte/icons/folder';
	import FolderOpen from '@lucide/svelte/icons/folder-open';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Lock from '@lucide/svelte/icons/lock';

	let { aktif }: { aktif: string } = $props();

	let ap = $state<AksiPohon>();

	$effect(simpanTertutup);

	// Buka folder-folder di atas kelas yang sedang dibuka (sekali per kelas, setelah folder dimuat)
	const folderAktif = $derived(
		appState.kelas?.id === aktif ? (appState.kelas.folder ?? null) : (appState.daftar.find((k) => k.id === aktif)?.folder ?? null)
	);
	$effect(() => {
		const path = jalurFolder(appState.folders, folderAktif);
		untrack(() => {
			for (const f of path) tertutup.delete(f.id);
		});
	});

	const baris = $derived(ratakanPohon(appState.folders, [...appState.daftar].sort(bandingKelas), null, tertutup));
	const INDEN = 0.75; // rem per tingkat

	// Pindah kelas tetap di halaman yang sama, kecuali halaman komponen (milik kelas tertentu)
	const halaman = $derived(router.bagian[2] && router.bagian[2] !== 'komponen' ? router.bagian[2] : 'mahasiswa');

	function gulirKe(el: HTMLElement) {
		el.scrollIntoView({ block: 'nearest' });
	}

	function aksiKonteks(item: Item, punyaIsi = false): Aksi[] {
		const awal: Aksi[] = [];
		if (item.jenis === 'folder') {
			const f = item.folder;
			if (punyaIsi) awal.push({ label: tertutup.has(f.id) ? 'Buka folder' : 'Tutup folder', jalankan: () => alihkanFolder(f.id) });
		} else {
			const k = item.kelas;
			if (k.id !== aktif) awal.push({ label: 'Buka', jalankan: () => router.pergi(`/kelas/${k.id}/${halaman}`) });
			awal.push({ label: 'Buka di tab baru', jalankan: () => window.open(`#/kelas/${k.id}/${halaman}`, '_blank') });
		}
		return ap?.aksi(item, awal) ?? [];
	}
</script>

{#each baris as b (b.jenis === 'folder' ? `f:${b.folder.id}` : `k:${b.kelas.id}`)}
	{#if b.jenis === 'folder'}
		{@const f = b.folder}
		{@const terbuka = b.punyaIsi && !tertutup.has(f.id)}
		{#snippet barisFolder(props: Record<string, unknown>)}
			<button
				{...props}
				type="button"
				class="text-sidebar-foreground hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent flex h-7 w-full items-center gap-1.5 rounded-md pr-2 text-left"
				style="padding-left: {0.25 + b.tingkat * INDEN}rem"
				aria-expanded={b.punyaIsi ? terbuka : undefined}
				title={f.nama}
				onclick={() => b.punyaIsi && alihkanFolder(f.id)}
			>
				<span class="text-muted-foreground grid size-4 shrink-0 place-items-center">
					{#if b.punyaIsi}
						{#if terbuka}<ChevronDown class="size-3.5" />{:else}<ChevronRight class="size-3.5" />{/if}
					{/if}
				</span>
				{#if terbuka}
					<FolderOpen class="text-muted-foreground size-4 shrink-0" />
				{:else}
					<FolderIcon class="text-muted-foreground size-4 shrink-0" />
				{/if}
				<span class="min-w-0 flex-1 truncate">{f.nama}</span>
			</button>
		{/snippet}
		<MenuKonteks judul={f.nama} aksi={() => aksiKonteks({ jenis: 'folder', folder: f }, b.punyaIsi)} children={barisFolder} />
	{:else}
		{@const k = b.kelas}
		{@const ini = k.id === aktif}
		{#snippet barisKelas(props: Record<string, unknown>)}
			{#if ini}
				<a
					{...props}
					use:gulirKe
					href="#/kelas/{k.id}/{halaman}"
					aria-current="page"
					class="bg-accent text-accent-foreground flex h-7 items-center gap-1.5 rounded-md pr-2 font-medium"
					style="padding-left: {0.25 + b.tingkat * INDEN}rem"
					title={namaKelas(k)}
				>
					<span class="size-4 shrink-0"></span>
					<BookOpen class="text-primary size-4 shrink-0" />
					<span class="min-w-0 flex-1 truncate">{namaKelas(k)}</span>
					{#if k.terkunci}<Lock class="text-muted-foreground size-3 shrink-0" />{/if}
				</a>
			{:else}
				<a
					{...props}
					href="#/kelas/{k.id}/{halaman}"
					class="text-sidebar-foreground hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent flex h-7 items-center gap-1.5 rounded-md pr-2"
					style="padding-left: {0.25 + b.tingkat * INDEN}rem"
					title={namaKelas(k)}
				>
					<span class="size-4 shrink-0"></span>
					<BookOpen class="text-muted-foreground size-4 shrink-0" />
					<span class="min-w-0 flex-1 truncate">{namaKelas(k)}</span>
					{#if k.terkunci}<Lock class="text-muted-foreground size-3 shrink-0" />{/if}
				</a>
			{/if}
		{/snippet}
		<MenuKonteks judul={namaKelas(k)} aksi={() => aksiKonteks({ jenis: 'kelas', kelas: k })} children={barisKelas} />
	{/if}
{:else}
	<p class="text-muted-foreground px-2 py-1 text-xs">Belum ada kelas.</p>
{/each}

<AksiPohon bind:this={ap} />
