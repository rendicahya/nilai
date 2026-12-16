<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { appState, pesanGalat } from '$lib/store.svelte';
	import { toast } from 'svelte-sonner';
	import LogIn from '@lucide/svelte/icons/log-in';
	import Lock from '@lucide/svelte/icons/lock';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';

	let proses = $state(false);
	async function masuk() {
		proses = true;
		try {
			await appState.masuk();
		} catch (e) {
			toast.error(pesanGalat(e));
		} finally {
			proses = false;
		}
	}
</script>

<main class="flex min-h-screen flex-col items-center justify-center px-6 py-12">
	<div class="w-full max-w-sm">
		<div class="mb-6 flex items-center gap-2.5">
			<span class="bg-primary text-primary-foreground grid size-8 place-items-center rounded-lg text-sm font-bold">N</span>
			<span class="text-lg font-semibold tracking-tight">Nilai</span>
		</div>
		<div class="panel p-6">
			<h1 class="text-xl font-semibold tracking-tight">Masuk</h1>
			<p class="text-muted-foreground mt-1.5 leading-relaxed">
				Kelola daftar kelas, komponen nilai, rekap berbobot, dan nilai huruf mahasiswa.
			</p>
			<Button class="mt-6 w-full" size="lg" onclick={masuk} disabled={proses}>
				{#if proses}<LoaderCircle class="animate-spin" /> Membuka jendela login…{:else}<LogIn /> Masuk dengan akun Google{/if}
			</Button>
		</div>
		<p class="text-muted-foreground mt-4 flex items-start gap-2 text-xs leading-relaxed">
			<Lock class="mt-0.5 size-3.5 shrink-0" />
			Data setiap dosen tersimpan terpisah dan hanya bisa dibuka oleh akun pemiliknya.
		</p>
	</div>
</main>
