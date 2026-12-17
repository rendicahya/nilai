<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { appState, pesanGalat } from '$lib/store.svelte';
	import { konfirmasi } from '$lib/konfirmasi.svelte';
	import { cekEmailAsisten, normalisasiEmail } from '$lib/domain/praktikum';
	import { toast } from 'svelte-sonner';
	import X from '@lucide/svelte/icons/x';
	import UserPlus from '@lucide/svelte/icons/user-plus';

	const asisten = $derived(appState.praktikum?.asisten ?? []);
	let email = $state('');
	let galat = $state('');
	let proses = $state(false);

	async function tambah(e: Event) {
		e.preventDefault();
		const err = cekEmailAsisten(email, asisten, appState.user?.email);
		if (err) return void (galat = err);
		galat = '';
		proses = true;
		try {
			await appState.tambahAsisten(email);
			toast.success(`${normalisasiEmail(email)} ditambahkan sebagai asisten.`);
			email = '';
		} catch (err) {
			galat = pesanGalat(err);
		} finally {
			proses = false;
		}
	}

	async function hapus(e: string) {
		const ok = await konfirmasi({
			judul: 'Hapus asisten',
			pesan: `${e} tidak bisa lagi membuka praktikum kelas ini. Komponen dan nilai praktikum yang sudah diisi tetap ada.`,
			tombol: 'Hapus asisten',
			bahaya: true
		});
		if (!ok) return;
		try {
			await appState.hapusAsisten(e);
		} catch (err) {
			toast.error(pesanGalat(err));
		}
	}
</script>

<section class="panel grid gap-3 p-5">
	<div>
		<h2 class="judul-bagian">Asisten praktikum</h2>
		<p class="text-muted-foreground mt-0.5 text-[13px]">
			Asisten masuk ke Nilai dengan akun Google yang emailnya didaftarkan di sini. Mereka bisa melihat daftar mahasiswa serta
			membuat dan mengisi komponen praktikum. Komponen nilai Anda, bobot, dan rekap tidak terlihat oleh mereka. Komponen praktikum
			muncul di menu kelas ini dan bisa diikutkan ke rekap seperti komponen lain.
		</p>
	</div>
	{#if asisten.length}
		<ul class="divide-y rounded-md border">
			{#each asisten as e (e)}
				<li class="flex h-9 items-center justify-between gap-2 pr-1 pl-3">
					<span class="min-w-0 truncate">{e}</span>
					<Button variant="ghost" size="icon-sm" title="Hapus asisten" onclick={() => hapus(e)}><X /></Button>
				</li>
			{/each}
		</ul>
	{/if}
	<form onsubmit={tambah} class="grid gap-1.5">
		<div class="flex gap-2">
			<Input type="email" bind:value={email} placeholder="asisten@student.ub.ac.id" class="max-w-sm" aria-label="Email asisten" />
			<Button type="submit" variant="outline" disabled={proses || !email.trim()}><UserPlus /> Tambah asisten</Button>
		</div>
		{#if galat}<p class="text-destructive text-xs">{galat}</p>{/if}
	</form>
</section>
