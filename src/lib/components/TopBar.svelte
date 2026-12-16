<script lang="ts">
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { appState } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { buatEksporKelas, namaFileEkspor } from '$lib/domain/eksporKelas';
	import { unduhJSON } from '$lib/ekspor';
	import Check from '@lucide/svelte/icons/check';
	import Lock from '@lucide/svelte/icons/lock';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import House from '@lucide/svelte/icons/house';
	import Download from '@lucide/svelte/icons/download';
	import LogOut from '@lucide/svelte/icons/log-out';

	const status = $derived(
		{
			tersimpan: 'Tersimpan',
			menyimpan: 'Menyimpan…',
			belum: 'Belum tersimpan',
			gagal: 'Gagal menyimpan'
		}[appState.statusSimpan]
	);

	// Folder dan kelas saja (tanpa mahasiswa/nilai) untuk diimpor ke aplikasi lain, mis. Aegis
	function ekspor() {
		const t = Date.now();
		unduhJSON(namaFileEkspor(t), buatEksporKelas(appState.folders, appState.daftar, t));
	}

	const namaPengguna = $derived(appState.user?.displayName || appState.user?.email || '');
	const inisial = $derived(
		namaPengguna
			.split(/[\s@.]+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((s) => s[0]!.toUpperCase())
			.join('')
	);
</script>

<header class="bg-card flex h-12 shrink-0 items-center gap-1 border-b px-4 text-[13px]">
	<a href="#/" class="mr-1 flex items-center gap-2 rounded-md py-1 pr-1.5" onclick={() => appState.tutup()} title="Daftar kelas">
		<span class="bg-primary text-primary-foreground grid size-6 place-items-center rounded-md text-xs font-bold">N</span>
		<span class="text-sm font-semibold tracking-tight">Nilai</span>
	</a>
	<div class="ml-auto flex items-center gap-3">
		{#if appState.kelas?.terkunci}
			<span class="bg-muted text-muted-foreground inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium">
				<Lock class="size-3" /> Terkunci
			</span>
		{/if}
		{#if appState.kelas}
			<span
				class="inline-flex shrink-0 items-center gap-1.5 text-xs {appState.statusSimpan === 'gagal'
					? 'text-destructive'
					: 'text-muted-foreground'}"
				title="Perubahan disimpan otomatis"
			>
				{#if appState.statusSimpan === 'menyimpan'}
					<LoaderCircle class="size-3.5 animate-spin" />
				{:else if appState.statusSimpan === 'gagal'}
					<CloudOff class="size-3.5" />
				{:else if appState.statusSimpan === 'belum'}
					<span class="size-1.5 rounded-full bg-amber-500"></span>
				{:else}
					<Check class="size-3.5" />
				{/if}
				{status}
			</span>
		{/if}
		<DropdownMenu.Root>
			<DropdownMenu.Trigger class="hover:bg-muted flex items-center gap-2 rounded-full p-0.5 pr-2" title={namaPengguna}>
				{#if appState.user?.photoURL}
					<img src={appState.user.photoURL} alt="" referrerpolicy="no-referrer" class="size-7 rounded-full" />
				{:else}
					<span class="bg-accent text-accent-foreground grid size-7 place-items-center rounded-full text-[11px] font-semibold">{inisial}</span>
				{/if}
				<span class="hidden max-w-40 truncate sm:inline">{appState.user?.displayName ?? appState.user?.email}</span>
			</DropdownMenu.Trigger>
			<DropdownMenu.Content align="end" class="w-60">
				<div class="px-2 py-1.5">
					<div class="truncate text-[13px] font-medium">{appState.user?.displayName ?? ''}</div>
					<div class="text-muted-foreground truncate text-xs">{appState.user?.email}</div>
				</div>
				<DropdownMenu.Separator />
				<DropdownMenu.Item onclick={() => router.pergi('/')}><House /> Daftar kelas</DropdownMenu.Item>
				<DropdownMenu.Item onclick={ekspor} disabled={appState.memuatDaftar}><Download /> Ekspor daftar kelas (JSON)</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Item onclick={() => appState.keluar()}><LogOut /> Keluar</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>
</header>
