<script lang="ts">
	import * as Dialog from '$lib/components/ui/dialog';
	import { Button } from '$lib/components/ui/button';
	import { appState, pesanGalat, type PindahSiap } from '$lib/store.svelte';
	import { ratakanPohon } from '$lib/domain/folder';
	import { bandingKelas, namaKelas } from '$lib/domain/kelas';
	import { toast } from 'svelte-sonner';
	import FolderIcon from '@lucide/svelte/icons/folder';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Lock from '@lucide/svelte/icons/lock';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	let {
		open = $bindable(false),
		ids,
		onselesai
	}: {
		open?: boolean;
		/** Id mahasiswa yang dipindah. */
		ids: string[];
		onselesai?: () => void;
	} = $props();

	let tujuan = $state<string | null>(null);
	let rencana = $state<PindahSiap | null>(null);
	let proses = $state(false);
	let galat = $state<string | null>(null);

	$effect(() => {
		if (open) {
			tujuan = null;
			rencana = null;
			galat = null;
		}
	});

	const idIni = $derived(appState.kelas?.id);
	const baris = $derived(
		ratakanPohon(appState.folders, [...appState.daftar].sort(bandingKelas), null, new Set())
	);
	const namaTujuan = $derived.by(() => {
		const r = appState.daftar.find((x) => x.id === tujuan);
		return r ? namaKelas(r) : '';
	});

	async function lanjut() {
		if (!tujuan) return;
		proses = true;
		galat = null;
		try {
			rencana = await appState.siapkanPindahMahasiswa(tujuan, ids);
		} catch (e) {
			galat = pesanGalat(e);
		} finally {
			proses = false;
		}
	}

	async function pindahkan() {
		if (!rencana) return;
		proses = true;
		galat = null;
		try {
			await appState.pindahkanMahasiswa(rencana);
			const r = rencana;
			toast.success(
				`${r.dipindah.length} mahasiswa dipindah ke ${namaTujuan}${r.digabung ? ` (${r.digabung} digabung dengan NIM yang sudah ada)` : ''}.`
			);
			open = false;
			onselesai?.();
		} catch (e) {
			galat = pesanGalat(e);
		} finally {
			proses = false;
		}
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>Pindahkan {ids.length} mahasiswa ke kelas lain</Dialog.Title>
			<Dialog.Description>
				{#if !rencana}
					Pilih kelas tujuan. Nilai ikut pindah ke komponen yang nama dan jenisnya sama di kelas tujuan.
				{:else}
					Periksa dulu sebelum memindahkan ke {namaTujuan}.
				{/if}
			</Dialog.Description>
		</Dialog.Header>

		{#if !rencana}
			<div class="max-h-80 overflow-y-auto border text-[13px]">
				{#each baris as b (b.jenis === 'folder' ? `f:${b.folder.id}` : `k:${b.kelas.id}`)}
					{#if b.jenis === 'folder'}
						<div class="text-muted-foreground flex items-center gap-1.5 px-2 py-1" style="padding-left: {0.5 + b.tingkat * 1.1}rem">
							<FolderIcon class="size-3.5 shrink-0" />
							<span class="truncate">{b.folder.nama}</span>
						</div>
					{:else}
						{@const nonaktif = b.kelas.id === idIni || b.kelas.terkunci}
						<button
							type="button"
							disabled={nonaktif}
							onclick={() => (tujuan = b.kelas.id)}
							class="flex w-full items-center gap-1.5 px-2 py-1 text-left disabled:opacity-40 {tujuan === b.kelas.id
								? 'bg-primary text-primary-foreground'
								: 'hover:bg-muted'}"
							style="padding-left: {0.5 + b.tingkat * 1.1}rem"
						>
							<BookOpen class="size-3.5 shrink-0" />
							<span class="truncate">{namaKelas(b.kelas)}</span>
							{#if b.kelas.id === idIni}
								<span class="ml-auto shrink-0 text-[11px] opacity-70">kelas ini</span>
							{:else if b.kelas.terkunci}
								<Lock class="ml-auto size-3 shrink-0" />
							{:else}
								<span class="ml-auto shrink-0 text-[11px] opacity-70">{b.kelas.jumlahMahasiswa} mhs</span>
							{/if}
						</button>
					{/if}
				{:else}
					<p class="text-muted-foreground px-3 py-6 text-center">Belum ada kelas lain.</p>
				{/each}
			</div>
		{:else}
			<div class="space-y-3 text-sm">
				<ul class="list-disc space-y-1 pl-5">
					{#if rencana.baru}<li>{rencana.baru} mahasiswa ditambahkan ke {namaTujuan}.</li>{/if}
					{#if rencana.digabung}
						<li>{rencana.digabung} mahasiswa sudah ada di {namaTujuan} (NIM sama); nilainya digabung ke baris yang sudah ada.</li>
					{/if}
					<li>Semua mahasiswa terpilih dihapus dari kelas ini.</li>
				</ul>
				{#if rencana.bentrok}
					<p class="text-muted-foreground">
						{rencana.bentrok} nilai tidak disalin karena di {namaTujuan} sudah terisi nilai lain; nilai di {namaTujuan} yang dipakai.
					</p>
				{/if}
				{#if rencana.hilang.length}
					<div class="border-destructive/40 bg-destructive/5 border p-3">
						<p class="flex items-center gap-1.5 font-medium"><TriangleAlert class="text-destructive size-4" /> Nilai berikut tidak ikut pindah</p>
						<p class="text-muted-foreground mt-1 text-xs">
							Tidak ada komponen atau kolom dengan nama dan jenis yang sama di {namaTujuan}. Buat dulu komponennya di sana bila nilai ini perlu
							dipertahankan.
						</p>
						<ul class="mt-2 list-disc pl-5 text-xs">
							{#each rencana.hilang as h (h)}<li>{h}</li>{/each}
						</ul>
					</div>
				{/if}
			</div>
		{/if}

		{#if galat}<p class="text-destructive text-sm">{galat}</p>{/if}

		<Dialog.Footer>
			{#if !rencana}
				<Button type="button" variant="outline" onclick={() => (open = false)}>Batal</Button>
				<Button type="button" disabled={!tujuan || proses} onclick={lanjut}>Lanjut</Button>
			{:else}
				<Button type="button" variant="outline" disabled={proses} onclick={() => (rencana = null)}>Kembali</Button>
				<Button type="button" variant={rencana.hilang.length ? 'destructive' : 'default'} disabled={proses} onclick={pindahkan}>Pindahkan</Button>
			{/if}
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
