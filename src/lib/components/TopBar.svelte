<script lang="ts">
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { appState } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { jalurFolder } from '$lib/domain/folder';
	import { namaKelas } from '$lib/domain/kelas';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Lock from '@lucide/svelte/icons/lock';

	const status = $derived(
		{
			tersimpan: 'Tersimpan',
			menyimpan: 'Menyimpan…',
			belum: 'Belum tersimpan',
			gagal: 'Gagal menyimpan'
		}[appState.statusSimpan]
	);
</script>

<header class="bg-sidebar flex h-10 shrink-0 items-center gap-2 border-b px-3">
	<a href="#/" class="font-semibold tracking-tight" onclick={() => appState.tutup()}>Nilai</a>
	{#if appState.kelas}
		{#each jalurFolder(appState.folders, appState.kelas.folder) as f (f.id)}
			<ChevronRight class="text-muted-foreground size-3.5 shrink-0" />
			<a
				href="#/"
				class="text-muted-foreground hover:text-foreground max-w-40 truncate"
				onclick={() => {
					appState.folderDipilih = f.id;
					appState.tutup();
				}}>{f.nama}</a
			>
		{/each}
		<ChevronRight class="text-muted-foreground size-3.5 shrink-0" />
		<span class="truncate font-medium">{namaKelas(appState.kelas)}</span>
		{#if appState.kelas.terkunci}
			<span class="text-muted-foreground inline-flex items-center gap-1 text-xs"><Lock class="size-3" /> Terkunci</span>
		{/if}
		<span
			class="ml-2 text-xs {appState.statusSimpan === 'gagal'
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
				<DropdownMenu.Item onclick={() => appState.keluar()}>Keluar</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>
</header>
