<script lang="ts">
	import { untrack } from 'svelte';
	import { appState } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { Button } from '$lib/components/ui/button';
	import PohonKelas from '$lib/components/PohonKelas.svelte';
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
	import Users from '@lucide/svelte/icons/users';
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import NotebookText from '@lucide/svelte/icons/notebook-text';
	import Scale from '@lucide/svelte/icons/scale';
	import Table from '@lucide/svelte/icons/table';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import Upload from '@lucide/svelte/icons/upload';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import Settings from '@lucide/svelte/icons/settings';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';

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
	const ikonJenis = { biasa: NotebookText, pg: ListChecks, tugas: ClipboardList } as const;
</script>

{#snippet tautan(path: string, label: string, aktif: boolean, Ikon: typeof Users, keterangan = '')}
	<a
		href="#/kelas/{id}/{path}"
		aria-current={aktif ? 'page' : undefined}
		class="group flex h-7 items-center gap-2 rounded-md px-2 {aktif
			? 'bg-accent text-accent-foreground font-medium'
			: 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}"
	>
		<Ikon class="size-4 shrink-0 {aktif ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'}" />
		<span class="min-w-0 flex-1 truncate">{label}</span>
		{#if keterangan}<span class="text-muted-foreground shrink-0 text-[11px] font-normal">{keterangan}</span>{/if}
	</a>
{/snippet}

{#snippet judulKelompok(label: string)}
	<div class="text-muted-foreground mt-3 mb-0.5 px-2 text-[11px] font-semibold tracking-wider uppercase">{label}</div>
{/snippet}

{#if !kelas}
	<div class="text-muted-foreground flex items-center gap-2 p-6">
		{#if appState.memuatKelas}<LoaderCircle class="size-4 animate-spin" /> Memuat kelas…{/if}
	</div>
{:else}
	<div class="flex h-full">
		<nav class="bg-sidebar w-72 shrink-0 overflow-y-auto border-r px-2 py-3 text-[13px] print:hidden" aria-label="Kelas">
			<PohonKelas aktif={id}>
			{#snippet menu()}
			{@render tautan('mahasiswa', 'Mahasiswa', hal === 'mahasiswa', Users, String(kelas.mahasiswa.length))}

			<div class="text-muted-foreground mt-3 mb-0.5 flex items-center justify-between pr-1 pl-2 text-[11px] font-semibold tracking-wider uppercase">
				Komponen nilai
				{#if !kelas.terkunci}
					<Button variant="ghost" size="icon-xs" title="Tambah komponen" onclick={() => (bukaTambah = true)}><Plus /></Button>
				{/if}
			</div>
			{#each kelas.komponen as k (k.id)}
				{@render tautan(
					`komponen/${k.id}`,
					k.nama,
					komponenId === k.id,
					ikonJenis[k.jenis],
					[jenisLabel[k.jenis], k.remedial ? 'Rem.' : ''].filter(Boolean).join(' · ')
				)}
			{:else}
				{#if kelas.terkunci}
					<p class="text-muted-foreground px-2 py-1 text-xs">Belum ada komponen.</p>
				{:else}
					<button
						type="button"
						class="text-muted-foreground hover:text-foreground hover:border-ring flex h-7 w-full items-center gap-2 rounded-md border border-dashed px-2 text-left"
						onclick={() => (bukaTambah = true)}
					>
						<Plus class="size-4" /> Tambah komponen
					</button>
				{/if}
			{/each}

			{@render judulKelompok('Rekap')}
			{@render tautan('bobot', 'Bobot & batas nilai', hal === 'bobot', Scale)}
			{@render tautan('rekap', 'Rekap nilai', hal === 'rekap', Table)}
			{@render tautan('distribusi', 'Distribusi', hal === 'distribusi', ChartColumn)}

			{@render judulKelompok('Alat')}
			{@render tautan('impor', 'Impor nilai', hal === 'impor', Upload)}
			{@render tautan('periksa', 'Periksa data', hal === 'periksa', ShieldCheck)}
			{@render tautan('pengaturan', 'Pengaturan kelas', hal === 'pengaturan', Settings)}
			{/snippet}
			</PohonKelas>
		</nav>

		<main class="bg-background min-w-0 flex-1 overflow-auto">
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
