<script lang="ts">
	import { untrack } from 'svelte';
	import { appState } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { Button } from '$lib/components/ui/button';
	import TambahKomponen from '$lib/components/TambahKomponen.svelte';
	import Mahasiswa from './Mahasiswa.svelte';
	import KomponenView from './KomponenView.svelte';
	import PengaturanRekap from './PengaturanRekap.svelte';
	import Rekap from './Rekap.svelte';
	import Distribusi from './Distribusi.svelte';
	import Impor from './Impor.svelte';
	import Periksa from './Periksa.svelte';
	import Pengaturan from './Pengaturan.svelte';
	import Plus from '@lucide/svelte/icons/plus';

	let { id }: { id: string } = $props();

	$effect(() => {
		const target = id;
		untrack(() => void appState.buka(target));
	});

	const hal = $derived(router.bagian[2] ?? 'mahasiswa');
	const komponenId = $derived(hal === 'komponen' ? router.bagian[3] : null);
	const kelas = $derived(appState.kelas?.id === id ? appState.kelas : null);
	let bukaTambah = $state(false);

	const jenisLabel = { biasa: '', pg: 'PG', tugas: 'Tugas' } as const;
</script>

{#snippet tautan(path: string, label: string, aktif: boolean, keterangan = '')}
	<a
		href="#/kelas/{id}/{path}"
		class="flex items-center justify-between gap-2 rounded-sm px-2 py-1 {aktif
			? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
			: 'hover:bg-sidebar-accent/60'}"
	>
		<span class="truncate">{label}</span>
		{#if keterangan}<span class="text-muted-foreground shrink-0 text-[11px]">{keterangan}</span>{/if}
	</a>
{/snippet}

{#if !kelas}
	<div class="text-muted-foreground p-6">{appState.memuatKelas ? 'Memuat kelas…' : ''}</div>
{:else}
	<div class="flex h-full">
		<nav class="bg-sidebar w-56 shrink-0 overflow-y-auto border-r p-2 text-[13px]">
			{@render tautan('mahasiswa', 'Mahasiswa', hal === 'mahasiswa', String(kelas.mahasiswa.length))}

			<div class="text-muted-foreground mt-4 mb-1 flex items-center justify-between px-2 text-[11px] font-medium uppercase tracking-wide">
				Komponen nilai
				{#if !kelas.terkunci}
					<Button variant="ghost" size="icon-xs" title="Tambah komponen" onclick={() => (bukaTambah = true)}><Plus /></Button>
				{/if}
			</div>
			{#each kelas.komponen as k (k.id)}
				{@render tautan(`komponen/${k.id}`, k.nama, komponenId === k.id, [jenisLabel[k.jenis], k.remedial ? 'Rem.' : ''].filter(Boolean).join(' · '))}
			{:else}
				<p class="text-muted-foreground px-2 text-xs">Belum ada komponen.</p>
			{/each}

			<div class="text-muted-foreground mt-4 mb-1 px-2 text-[11px] font-medium uppercase tracking-wide">Rekap</div>
			{@render tautan('bobot', 'Bobot & batas nilai', hal === 'bobot')}
			{@render tautan('rekap', 'Rekap', hal === 'rekap')}
			{@render tautan('distribusi', 'Distribusi', hal === 'distribusi')}

			<div class="text-muted-foreground mt-4 mb-1 px-2 text-[11px] font-medium uppercase tracking-wide">Alat</div>
			{@render tautan('impor', 'Impor nilai', hal === 'impor')}
			{@render tautan('periksa', 'Periksa data', hal === 'periksa')}
			{@render tautan('pengaturan', 'Pengaturan kelas', hal === 'pengaturan')}
		</nav>

		<main class="min-w-0 flex-1 overflow-auto">
			{#if hal === 'mahasiswa'}
				<Mahasiswa {kelas} />
			{:else if hal === 'komponen' && komponenId}
				{@const k = kelas.komponen.find((x) => x.id === komponenId)}
				{#if k}
					{#key k.id}
						<KomponenView {kelas} komponen={k} />
					{/key}
				{:else}
					<p class="text-muted-foreground p-6">Komponen tidak ditemukan.</p>
				{/if}
			{:else if hal === 'bobot'}
				<PengaturanRekap {kelas} />
			{:else if hal === 'rekap'}
				<Rekap {kelas} />
			{:else if hal === 'distribusi'}
				<Distribusi {kelas} />
			{:else if hal === 'impor'}
				<Impor {kelas} />
			{:else if hal === 'periksa'}
				<Periksa {kelas} />
			{:else if hal === 'pengaturan'}
				<Pengaturan {kelas} />
			{/if}
		</main>
	</div>
	<TambahKomponen {kelas} bind:open={bukaTambah} />
{/if}
