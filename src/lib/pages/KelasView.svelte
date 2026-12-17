<script lang="ts">
	import { untrack } from 'svelte';
	import { appState } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { namaKelas } from '$lib/domain/kelas';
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
	import FlaskConical from '@lucide/svelte/icons/flask-conical';
	import Lock from '@lucide/svelte/icons/lock';
	import type { Komponen } from '$lib/domain/types';

	// id: kelas sendiri (dosen). pid: praktikum kelas dosen lain (asisten).
	let { id, pid }: { id?: string; pid?: string } = $props();

	$effect(() => {
		const k = id;
		const p = pid;
		untrack(() => void (p ? appState.bukaPraktikum(p) : k ? appState.buka(k) : undefined));
	});

	const asisten = $derived(!!pid);
	const hal = $derived(router.bagian[2] ?? 'mahasiswa');
	const komponenId = $derived(hal === 'komponen' ? router.bagian[3] : null);
	const kelas = $derived(
		pid
			? appState.peran === 'asisten' && appState.pid === pid
				? appState.kelas
				: null
			: appState.peran === 'dosen' && appState.kelas?.id === id
				? appState.kelas
				: null
	);
	const komponenSendiri = $derived(kelas?.komponen.filter((k) => !k.praktikum) ?? []);
	const komponenPrak = $derived(kelas?.komponen.filter((k) => k.praktikum) ?? []);
	// Asisten hanya punya halaman mahasiswa (lihat saja), komponen praktikum, dan impor
	const halamanAsisten = ['mahasiswa', 'komponen', 'impor'];
	let bukaTambah = $state(false);
	let bukaTambahPrak = $state(false);

	// Lebar kolom pohon kelas bisa digeser lewat pemisahnya; disimpan di peramban
	const LEBAR_MIN = 160;
	const LEBAR_MAKS = 520;
	const LEBAR_AWAL = 240;
	const KUNCI_LEBAR = 'nilai.lebarPohon';

	function bacaLebar() {
		const n = Number(localStorage.getItem(KUNCI_LEBAR));
		return n >= LEBAR_MIN && n <= LEBAR_MAKS ? n : LEBAR_AWAL;
	}

	let lebar = $state(bacaLebar());
	let geser: { x: number; lebar: number } | null = $state(null);

	function aturLebar(n: number) {
		lebar = Math.round(Math.min(LEBAR_MAKS, Math.max(LEBAR_MIN, n)));
	}
	function simpanLebar() {
		localStorage.setItem(KUNCI_LEBAR, String(lebar));
	}

	function mulaiGeser(e: PointerEvent) {
		if (e.button !== 0) return;
		e.preventDefault();
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		geser = { x: e.clientX, lebar };
	}
	function saatGeser(e: PointerEvent) {
		if (geser) aturLebar(geser.lebar + e.clientX - geser.x);
	}
	function selesaiGeser() {
		if (!geser) return;
		geser = null;
		simpanLebar();
	}
	function tombolPemisah(e: KeyboardEvent) {
		const langkah = e.shiftKey ? 48 : 16;
		if (e.key === 'ArrowLeft') aturLebar(lebar - langkah);
		else if (e.key === 'ArrowRight') aturLebar(lebar + langkah);
		else if (e.key === 'Home') aturLebar(LEBAR_MIN);
		else if (e.key === 'End') aturLebar(LEBAR_MAKS);
		else return;
		e.preventDefault();
		simpanLebar();
	}
	function aturUlangLebar() {
		lebar = LEBAR_AWAL;
		simpanLebar();
	}

	const jenisLabel = { biasa: '', pg: 'PG', tugas: 'Tugas' } as const;
	const ikonJenis = { biasa: NotebookText, pg: ListChecks, tugas: ClipboardList } as const;
</script>

{#snippet tautan(path: string, label: string, aktif: boolean, Ikon: typeof Users, keterangan = '')}
	<a
		href="#{appState.akar}/{path}"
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

{#snippet daftarKomponen(judul: string, daftar: Komponen[], tambah: () => void)}
	<div class="text-muted-foreground mt-3 mb-0.5 flex items-center justify-between pr-1 pl-2 text-[11px] font-semibold tracking-wider uppercase">
		{judul}
		{#if !kelas?.terkunci}
			<Button variant="ghost" size="icon-xs" title="Tambah komponen" onclick={tambah}><Plus /></Button>
		{/if}
	</div>
	{#each daftar as k (k.id)}
		{@render tautan(
			`komponen/${k.id}`,
			k.nama,
			komponenId === k.id,
			ikonJenis[k.jenis],
			[jenisLabel[k.jenis], k.remedial ? 'Rem.' : ''].filter(Boolean).join(' · ')
		)}
	{:else}
		{#if kelas?.terkunci}
			<p class="text-muted-foreground px-2 py-1 text-xs">Belum ada komponen.</p>
		{:else}
			<button
				type="button"
				class="text-muted-foreground hover:text-foreground hover:border-ring flex h-7 w-full items-center gap-2 rounded-md border border-dashed px-2 text-left"
				onclick={tambah}
			>
				<Plus class="size-4" /> Tambah komponen
			</button>
		{/if}
	{/each}
{/snippet}

{#snippet judulKelompok(label: string)}
	<div class="text-muted-foreground mt-3 mb-0.5 px-2 text-[11px] font-semibold tracking-wider uppercase">{label}</div>
{/snippet}

{#if !kelas}
	<div class="text-muted-foreground flex items-center gap-2 p-6">
		{#if appState.memuatKelas}<LoaderCircle class="size-4 animate-spin" /> Memuat kelas…{/if}
	</div>
{:else}
	<div class="flex h-full {geser ? 'cursor-col-resize select-none' : ''}">
		<nav
			class="bg-sidebar shrink-0 overflow-y-auto px-2 py-3 text-[13px] print:hidden"
			style:width="{lebar}px"
			aria-label="Daftar kelas"
		>
			{#if asisten}
				<div class="text-muted-foreground mb-1 px-2 text-[11px] font-semibold tracking-wider uppercase">Praktikum diasisteni</div>
				{#each appState.daftarAsisten as u (u.pid)}
					<a
						href="#/praktikum/{u.pid}/{halamanAsisten.includes(hal) ? hal : 'mahasiswa'}"
						aria-current={u.pid === pid ? 'page' : undefined}
						class="flex h-7 items-center gap-2 rounded-md px-2 {u.pid === pid
							? 'bg-accent text-accent-foreground font-medium'
							: 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}"
						title="{namaKelas(u)} · {u.namaDosen}"
					>
						<FlaskConical class="size-4 shrink-0 {u.pid === pid ? 'text-primary' : 'text-muted-foreground'}" />
						<span class="min-w-0 flex-1 truncate">{namaKelas(u)}</span>
						{#if u.terkunci}<Lock class="text-muted-foreground size-3 shrink-0" />{/if}
					</a>
				{/each}
			{:else}
				<div class="text-muted-foreground mb-1 px-2 text-[11px] font-semibold tracking-wider uppercase">Kelas</div>
				<PohonKelas aktif={id ?? ''} />
			{/if}
		</nav>

		<!-- Pemisah: seret untuk mengubah lebar, klik ganda untuk lebar semula, atau panah kiri/kanan saat terfokus.
		     Separator yang bisa difokus adalah widget ARIA yang sah, tetapi Svelte menganggapnya non-interaktif. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
		<div
			role="separator"
			aria-orientation="vertical"
			aria-label="Ubah lebar daftar kelas"
			aria-valuenow={lebar}
			aria-valuemin={LEBAR_MIN}
			aria-valuemax={LEBAR_MAKS}
			tabindex="0"
			title="Seret untuk mengubah lebar daftar kelas"
			class="group relative w-px shrink-0 cursor-col-resize bg-border outline-none print:hidden"
			onpointerdown={mulaiGeser}
			onpointermove={saatGeser}
			onpointerup={selesaiGeser}
			onpointercancel={selesaiGeser}
			onkeydown={tombolPemisah}
			ondblclick={aturUlangLebar}
		>
			<div
				class="absolute inset-y-0 -left-1 z-10 w-[9px] transition-colors group-hover:bg-primary/25 group-focus-visible:bg-primary/40 {geser
					? 'bg-primary/40'
					: ''}"
			></div>
		</div>

		<nav class="bg-sidebar w-56 shrink-0 overflow-y-auto border-r px-2 py-3 text-[13px] print:hidden" aria-label="Menu kelas">
			<div class="text-foreground mb-2 flex items-start gap-2 px-2 font-semibold" title={namaKelas(kelas)}>
				<span class="min-w-0 flex-1 leading-snug break-words">{namaKelas(kelas)}</span>
			</div>
			{#if asisten && appState.praktikum}
				<p class="text-muted-foreground -mt-1.5 mb-2 px-2 text-xs">Asisten praktikum · dosen {appState.praktikum.namaDosen}</p>
			{/if}
		{@render tautan('mahasiswa', 'Mahasiswa', hal === 'mahasiswa', Users, String(kelas.mahasiswa.length))}

		{#if asisten}
			{@render daftarKomponen('Komponen praktikum', komponenPrak, () => (bukaTambahPrak = true))}
			{@render judulKelompok('Alat')}
			{@render tautan('impor', 'Impor nilai', hal === 'impor', Upload)}
		{:else}
		{@render daftarKomponen('Komponen nilai', komponenSendiri, () => (bukaTambah = true))}
		{#if appState.praktikum}
			{@render daftarKomponen('Praktikum', komponenPrak, () => (bukaTambahPrak = true))}
		{/if}

		{@render judulKelompok('Rekap')}
		{@render tautan('bobot', 'Bobot & batas nilai', hal === 'bobot', Scale)}
		{@render tautan('rekap', 'Rekap nilai', hal === 'rekap', Table)}
		{@render tautan('distribusi', 'Distribusi', hal === 'distribusi', ChartColumn)}

		{@render judulKelompok('Alat')}
		{@render tautan('impor', 'Impor nilai', hal === 'impor', Upload)}
		{@render tautan('periksa', 'Periksa data', hal === 'periksa', ShieldCheck)}
		{@render tautan('pengaturan', 'Pengaturan kelas', hal === 'pengaturan', Settings)}
		{/if}
		</nav>

		<main class="bg-background min-w-0 flex-1 overflow-auto">
			{#if asisten && !halamanAsisten.includes(hal)}
				<p class="text-muted-foreground p-6">Halaman ini hanya untuk dosen pengampu.</p>
			{:else if hal === 'mahasiswa'}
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
	{#if !asisten}<TambahKomponen {kelas} bind:open={bukaTambah} />{/if}
	<TambahKomponen {kelas} bind:open={bukaTambahPrak} praktikum />
{/if}
