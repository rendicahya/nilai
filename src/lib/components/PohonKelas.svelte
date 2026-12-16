<script lang="ts">
	// Pohon folder dan kelas di sidebar halaman kelas. Kelas yang sedang dibuka
	// dibentangkan dan menampilkan menunya (snippet `menu`) tepat di bawahnya.
	import type { Snippet } from 'svelte';
	import { untrack } from 'svelte';
	import { appState } from '$lib/store.svelte';
	import { bandingKelas, namaKelas } from '$lib/domain/kelas';
	import { jalurFolder, ratakanPohon } from '$lib/domain/folder';
	import { tertutup, simpanTertutup, alihkanFolder } from '$lib/folderTertutup.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import FolderIcon from '@lucide/svelte/icons/folder';
	import FolderOpen from '@lucide/svelte/icons/folder-open';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Lock from '@lucide/svelte/icons/lock';

	let { aktif, menu }: { aktif: string; menu: Snippet } = $props();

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
	// Kelas aktif tidak tampil (daftar belum dimuat, atau foldernya ditutup): menu tetap ditampilkan di atas
	const aktifTampil = $derived(baris.some((b) => b.jenis === 'kelas' && b.kelas.id === aktif));
	const INDEN = 0.75; // rem per tingkat

	function gulirKe(el: HTMLElement) {
		el.scrollIntoView({ block: 'nearest' });
	}
</script>

{#if !aktifTampil}
	<div class="mb-3 border-b pb-3">
		{#if appState.kelas?.id === aktif}
			<div class="text-foreground mb-1 flex h-7 items-center gap-2 px-2.5 font-semibold" title={namaKelas(appState.kelas)}>
				<BookOpen class="text-primary size-4 shrink-0" />
				<span class="min-w-0 flex-1 truncate">{namaKelas(appState.kelas)}</span>
			</div>
		{/if}
		{@render menu()}
	</div>
{/if}

{#each baris as b (b.jenis === 'folder' ? `f:${b.folder.id}` : `k:${b.kelas.id}`)}
	{#if b.jenis === 'folder'}
		{@const f = b.folder}
		{@const terbuka = b.punyaIsi && !tertutup.has(f.id)}
		<button
			type="button"
			class="text-sidebar-foreground hover:bg-sidebar-accent flex h-7 w-full items-center gap-1.5 rounded-md pr-2 text-left"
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
	{:else}
		{@const k = b.kelas}
		{@const ini = k.id === aktif}
		{#if ini}
			<div use:gulirKe class="text-foreground flex h-7 items-center gap-1.5 rounded-md pr-2 font-semibold" style="padding-left: {0.25 + b.tingkat * INDEN}rem" title={namaKelas(k)}>
				<span class="text-muted-foreground grid size-4 shrink-0 place-items-center"><ChevronDown class="size-3.5" /></span>
				<BookOpen class="text-primary size-4 shrink-0" />
				<span class="min-w-0 flex-1 truncate">{namaKelas(k)}</span>
				{#if k.terkunci}<Lock class="text-muted-foreground size-3 shrink-0" />{/if}
			</div>
			<div class="border-border mb-1 border-l py-0.5 pl-1.5" style="margin-left: {0.75 + b.tingkat * INDEN}rem">
				{@render menu()}
			</div>
		{:else}
			<a
				href="#/kelas/{k.id}/mahasiswa"
				class="text-sidebar-foreground hover:bg-sidebar-accent flex h-7 items-center gap-1.5 rounded-md pr-2"
				style="padding-left: {0.25 + b.tingkat * INDEN}rem"
				title={namaKelas(k)}
			>
				<span class="size-4 shrink-0"></span>
				<BookOpen class="text-muted-foreground size-4 shrink-0" />
				<span class="min-w-0 flex-1 truncate">{namaKelas(k)}</span>
				{#if k.terkunci}<Lock class="text-muted-foreground size-3 shrink-0" />{/if}
			</a>
		{/if}
	{/if}
{/each}
