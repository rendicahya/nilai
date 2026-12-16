<script lang="ts">
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { appState } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { folderSah, jalurFolder, subfolder } from '$lib/domain/folder';
	import { bandingKelas, namaKelas } from '$lib/domain/kelas';
	import type { Folder } from '$lib/domain/types';
	import { buatEksporKelas, namaFileEkspor } from '$lib/domain/eksporKelas';
	import { unduhJSON } from '$lib/ekspor';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Check from '@lucide/svelte/icons/check';
	import FolderIcon from '@lucide/svelte/icons/folder';
	import Lock from '@lucide/svelte/icons/lock';

	const status = $derived(
		{
			tersimpan: 'Tersimpan',
			menyimpan: 'Menyimpan…',
			belum: 'Belum tersimpan',
			gagal: 'Gagal menyimpan'
		}[appState.statusSimpan]
	);

	const folderKelas = $derived(appState.kelas ? folderSah(appState.folders, appState.kelas.folder) : null);
	const jalur = $derived(jalurFolder(appState.folders, folderKelas));
	// Kelas lain di folder yang sama, diurutkan seperti di pohon
	const kelasSefolder = $derived(
		appState.daftar.filter((k) => folderSah(appState.folders, k.folder) === folderKelas).sort(bandingKelas)
	);

	function sorotFolder(f: Folder) {
		appState.folderDipilih = f.id;
		appState.tutup();
		router.pergi('/');
	}

	function pindahKelas(id: string) {
		if (id === appState.kelas?.id) return;
		// Halaman komponen khusus milik kelas ini; selain itu tetap di halaman yang sama
		const hal = router.bagian[2];
		router.pergi(`/kelas/${id}${hal && hal !== 'komponen' ? '/' + hal : ''}`);
	}

	// Folder dan kelas saja (tanpa mahasiswa/nilai) untuk diimpor ke aplikasi lain, mis. Aegis
	function ekspor() {
		const t = Date.now();
		unduhJSON(namaFileEkspor(t), buatEksporKelas(appState.folders, appState.daftar, t));
	}

	const pemicu ='hover:bg-muted inline-flex min-w-0 items-center gap-0.5 rounded-sm px-1 py-0.5';
</script>

<header class="bg-sidebar flex h-10 shrink-0 items-center gap-1.5 border-b px-3">
	<a href="#/" class="font-semibold tracking-tight" onclick={() => appState.tutup()}>Nilai</a>
	{#if appState.kelas}
		{#each jalur as f (f.id)}
			<ChevronRight class="text-muted-foreground size-3.5 shrink-0" />
			<DropdownMenu.Root>
				<DropdownMenu.Trigger class="{pemicu} text-muted-foreground hover:text-foreground" title="Pilih folder setingkat">
					<span class="max-w-40 truncate">{f.nama}</span>
					<ChevronDown class="size-3 shrink-0 opacity-60" />
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="start" class="max-h-80 min-w-48 overflow-y-auto">
					<DropdownMenu.Label class="text-muted-foreground font-normal">Folder setingkat</DropdownMenu.Label>
					{#each subfolder(appState.folders, f.induk ?? null) as s (s.id)}
						<DropdownMenu.Item onclick={() => sorotFolder(s)}>
							<FolderIcon class="text-muted-foreground" />
							<span class="truncate {s.id === f.id ? 'font-medium' : ''}">{s.nama}</span>
							{#if s.id === f.id}<Check class="ml-auto" />{/if}
						</DropdownMenu.Item>
					{/each}
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		{/each}
		<ChevronRight class="text-muted-foreground size-3.5 shrink-0" />
		<DropdownMenu.Root>
			<DropdownMenu.Trigger class="{pemicu} font-medium" title="Pindah ke kelas lain di folder ini">
				<span class="truncate">{namaKelas(appState.kelas)}</span>
				<ChevronDown class="text-muted-foreground size-3 shrink-0" />
			</DropdownMenu.Trigger>
			<DropdownMenu.Content align="start" class="max-h-80 min-w-48 overflow-y-auto">
				<DropdownMenu.Label class="text-muted-foreground font-normal">
					{jalur.length ? 'Kelas di folder ini' : 'Kelas di tingkat teratas'}
				</DropdownMenu.Label>
				{#each kelasSefolder as k (k.id)}
					{@const aktif = k.id === appState.kelas.id}
					<DropdownMenu.Item onclick={() => pindahKelas(k.id)}>
						<span class="truncate {aktif ? 'font-medium' : ''}">{namaKelas(k)}</span>
						{#if aktif}<Check class="ml-auto" />{/if}
					</DropdownMenu.Item>
				{/each}
			</DropdownMenu.Content>
		</DropdownMenu.Root>
		{#if appState.kelas.terkunci}
			<span class="text-muted-foreground inline-flex items-center gap-1 text-xs"><Lock class="size-3" /> Terkunci</span>
		{/if}
		<span
			class="ml-2 shrink-0 text-xs {appState.statusSimpan === 'gagal'
				? 'text-destructive'
				: 'text-muted-foreground'}">{status}</span
		>
	{/if}
	<div class="ml-auto">
		<DropdownMenu.Root>
			<DropdownMenu.Trigger class="hover:bg-muted rounded-md px-2 py-1 text-xs">
				{appState.user?.displayName ?? appState.user?.email}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content align="end" class="w-56">
				<DropdownMenu.Label class="text-muted-foreground truncate font-normal">{appState.user?.email}</DropdownMenu.Label>
				<DropdownMenu.Separator />
				<DropdownMenu.Item onclick={() => router.pergi('/')}>Daftar kelas</DropdownMenu.Item>
				<DropdownMenu.Item onclick={ekspor} disabled={appState.memuatDaftar}>Ekspor daftar kelas (JSON)</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Item onclick={() => appState.keluar()}>Keluar</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>
</header>
