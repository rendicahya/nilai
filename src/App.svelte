<script lang="ts">
	import { Toaster } from '$lib/components/ui/sonner';
	import Konfirmasi from '$lib/components/Konfirmasi.svelte';
	import TopBar from '$lib/components/TopBar.svelte';
	import Login from '$lib/pages/Login.svelte';
	import Beranda from '$lib/pages/Beranda.svelte';
	import KelasView from '$lib/pages/KelasView.svelte';
	import { firebaseSiap } from '$lib/firebase';
	import { appState } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { toast } from 'svelte-sonner';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';

	appState.mulai();

	$effect(() => {
		if (appState.galat) {
			toast.error(appState.galat);
			appState.galat = null;
		}
	});

	const kelasId = $derived(router.bagian[0] === 'kelas' ? router.bagian[1] : null);
	// Praktikum kelas dosen lain yang dibuka sebagai asisten
	const pidPraktikum = $derived(router.bagian[0] === 'praktikum' ? router.bagian[1] : null);

	// Tautan lama #/folder/<id>: folder tidak punya halaman sendiri lagi, cukup disorot di pohon
	$effect(() => {
		if (router.bagian[0] === 'folder') {
			appState.folderDipilih = router.bagian[1] ?? null;
			router.pergi('/');
		}
	});
</script>

<Toaster position="bottom-right" />
<Konfirmasi />

{#if !firebaseSiap}
	<main class="mx-auto max-w-lg px-6 py-24">
		<h1 class="text-lg font-semibold">Konfigurasi belum lengkap</h1>
		<p class="text-muted-foreground mt-2">
			Variabel <code class="font-mono">VITE_FIREBASE_*</code> belum diisi saat build. Lihat
			<code class="font-mono">.env.example</code>.
		</p>
	</main>
{:else if !appState.authSiap}
	<div class="text-muted-foreground flex min-h-screen items-center justify-center gap-2">
		<LoaderCircle class="size-4 animate-spin" /> Memuat…
	</div>
{:else if !appState.user}
	<Login />
{:else}
	<div class="flex h-screen flex-col">
		<TopBar />
		<div class="min-h-0 flex-1">
			{#if kelasId}
				{#key kelasId}
					<KelasView id={kelasId} />
				{/key}
			{:else if pidPraktikum}
				{#key pidPraktikum}
					<KelasView pid={pidPraktikum} />
				{/key}
			{:else}
				<Beranda />
			{/if}
		</div>
	</div>
{/if}
