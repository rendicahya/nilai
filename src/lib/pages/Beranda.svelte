<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Dialog from '$lib/components/ui/dialog';
	import { appState, pesanGalat } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { kelasBaru } from '$lib/domain/kelas';
	import { konfirmasi } from '$lib/konfirmasi.svelte';
	import { toast } from 'svelte-sonner';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Lock from '@lucide/svelte/icons/lock';

	let bukaBaru = $state(false);
	let nama = $state('');
	let proses = $state(false);

	const tgl = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

	async function buat(e: Event) {
		e.preventDefault();
		const n = nama.trim();
		if (!n) return;
		proses = true;
		try {
			const k = kelasBaru(n);
			await appState.tulis(k);
			bukaBaru = false;
			nama = '';
			router.pergi(`/kelas/${k.id}/mahasiswa`);
		} catch (err) {
			toast.error(pesanGalat(err));
		} finally {
			proses = false;
		}
	}

	async function hapus(id: string, n: string) {
		const ok = await konfirmasi({
			judul: 'Hapus kelas',
			pesan: `Kelas "${n}" beserta seluruh nilainya akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.`,
			tombol: 'Hapus kelas',
			bahaya: true
		});
		if (!ok) return;
		try {
			await appState.hapus(id);
			toast.success(`Kelas "${n}" dihapus.`);
		} catch (err) {
			toast.error(pesanGalat(err));
		}
	}
</script>

<div class="mx-auto max-w-4xl px-6 py-6">
	<div class="flex items-end justify-between gap-4">
		<div>
			<h1 class="text-base font-semibold">Daftar kelas</h1>
			<p class="text-muted-foreground text-xs">Satu kelas berisi daftar mahasiswa, komponen nilai, dan rekap.</p>
		</div>
		<Button onclick={() => (bukaBaru = true)}><Plus /> Kelas baru</Button>
	</div>

	<div class="mt-4 overflow-x-auto border bg-card">
		<table class="grid-table">
			<thead>
				<tr>
					<th class="w-full">Nama kelas</th>
					<th class="num">Mahasiswa</th>
					<th class="num">Komponen</th>
					<th>Terakhir diubah</th>
					<th></th>
				</tr>
			</thead>
			<tbody>
				{#if appState.memuatDaftar && appState.daftar.length === 0}
					<tr><td colspan="5" class="text-muted-foreground py-6 text-center">Memuat…</td></tr>
				{:else if appState.daftar.length === 0}
					<tr>
						<td colspan="5" class="text-muted-foreground py-8 text-center">
							Belum ada kelas. Klik <span class="text-foreground font-medium">Kelas baru</span> untuk memulai.
						</td>
					</tr>
				{/if}
				{#each appState.daftar as k (k.id)}
					<tr>
						<td>
							<a class="text-primary font-medium hover:underline" href="#/kelas/{k.id}/mahasiswa">{k.nama}</a>
							{#if k.terkunci}<Lock class="text-muted-foreground ml-1 inline size-3" />{/if}
						</td>
						<td class="num">{k.jumlahMahasiswa}</td>
						<td class="num">{k.jumlahKomponen}</td>
						<td class="text-muted-foreground">{k.diubah ? tgl.format(k.diubah) : ''}</td>
						<td class="w-8 p-0!">
							<Button variant="ghost" size="icon-sm" title="Hapus kelas" onclick={() => hapus(k.id, k.nama)}><Trash /></Button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<Dialog.Root bind:open={bukaBaru}>
	<Dialog.Content>
		<form onsubmit={buat} class="grid gap-4">
			<Dialog.Header>
				<Dialog.Title>Kelas baru</Dialog.Title>
				<Dialog.Description>Mis. "Pemrograman Web A — Ganjil 2026/2027".</Dialog.Description>
			</Dialog.Header>
			<div class="grid gap-1.5">
				<Label for="nama-kelas">Nama kelas</Label>
				<Input id="nama-kelas" bind:value={nama} maxlength={200} autofocus />
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (bukaBaru = false)}>Batal</Button>
				<Button type="submit" disabled={proses || !nama.trim()}>Buat kelas</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
