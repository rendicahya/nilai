<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { appState, pesanGalat } from '$lib/store.svelte';
	import { toast } from 'svelte-sonner';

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

<main class="flex min-h-screen items-center justify-center px-6">
	<div class="w-full max-w-sm border bg-card p-6">
		<h1 class="text-base font-semibold">Nilai</h1>
		<p class="text-muted-foreground mt-1 leading-relaxed">
			Pengelolaan nilai mahasiswa: daftar kelas, komponen nilai, rekap berbobot, dan nilai huruf.
		</p>
		<Button class="mt-5 w-full" size="lg" onclick={masuk} disabled={proses}>
			{proses ? 'Membuka jendela login…' : 'Masuk dengan akun Google'}
		</Button>
		<p class="text-muted-foreground mt-4 text-xs leading-relaxed">
			Data setiap dosen tersimpan terpisah dan hanya bisa dibuka oleh akun pemiliknya.
		</p>
	</div>
</main>
