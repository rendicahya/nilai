<script lang="ts">
	import { untrack } from 'svelte';
	import Halaman from '$lib/components/Halaman.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Input } from '$lib/components/ui/input';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { appState } from '$lib/store.svelte';
	import { router } from '$lib/router.svelte';
	import { analisaImpor, infoImpor, parseTempelan, petaTarget, targetImpor, tulisImpor, type OpsiImpor } from '$lib/domain/impor';
	import { cekNamaKomponen, komponenBiasa } from '$lib/domain/kelas';
	import { formatNilai } from '$lib/domain/nilai';
	import type { Kelas } from '$lib/domain/types';
	import { toast } from 'svelte-sonner';

	let { kelas }: { kelas: Kelas } = $props();

	let teks = $state('');
	const values = $derived(parseTempelan(teks));
	const info = $derived.by(() => {
		try {
			return values.length ? infoImpor(kelas, values) : null;
		} catch {
			return null;
		}
	});

	let kolomNim = $state(0);
	let kolomNilai = $state(0);
	let adaHeader = $state(false);
	let skala = $state<OpsiImpor['skala']>('auto');
	let target = $state('');
	let namaBaru = $state('');
	let timpa = $state(true);
	const BARU = '__baru__';

	// Tebakan diperbarui setiap data tempelan berubah
	$effect(() => {
		if (!info) return;
		kolomNim = info.tebakNim;
		kolomNilai = info.tebakNilai;
		adaHeader = info.adaHeader;
		const targets = info.targets;
		untrack(() => {
			if (!target || (target !== BARU && !targets.some((t) => t.label === target))) target = targets[0]?.label ?? BARU;
		});
	});
	$effect(() => {
		if (info && adaHeader) namaBaru = String(values[0]?.[kolomNilai] ?? '').trim();
	});

	const opsi = $derived<OpsiImpor>({ kolomNim, kolomNilai, adaHeader, skala, target: target === BARU ? '' : target, targetBaru: target === BARU, timpa });
	const hasil = $derived(info ? analisaImpor(kelas, values, opsi) : null);

	function jalankan() {
		if (!hasil || hasil.cocok === 0) return void toast.error('Tidak ada nilai yang bisa diimpor.');
		let komponenId = '';
		let ringkas = { ditulis: 0, dilewati: 0 };
		if (opsi.targetBaru) {
			const n = namaBaru.trim();
			const err = cekNamaKomponen(kelas, n);
			if (err) return void toast.error(err);
			const k = komponenBiasa(n);
			// Asisten hanya bisa membuat komponen praktikum
			if (appState.peran === 'asisten') k.praktikum = true;
			komponenId = k.id;
			appState.ubah((kl) => {
				kl.komponen.push(k);
				const baru = kl.komponen[kl.komponen.length - 1];
				if (baru.jenis === 'biasa') ringkas = tulisImpor(kl, baru.nilai, hasil.nilai, true);
			});
		} else {
			const t = targetImpor(kelas).find((x) => x.label === target);
			if (!t) return void toast.error('Pilih tujuan impor.');
			komponenId = t.komponenId;
			appState.ubah((kl) => {
				const k = kl.komponen.find((x) => x.id === t.komponenId);
				const peta = k && petaTarget(k, t);
				if (peta) ringkas = tulisImpor(kl, peta, hasil.nilai, timpa);
			});
		}
		toast.success(`${ringkas.ditulis} nilai diimpor${ringkas.dilewati ? `, ${ringkas.dilewati} dilewati karena sudah berisi` : ''}.`);
		teks = '';
		router.pergi(`${appState.akar}/komponen/${komponenId}`);
	}

	const sel = 'border-input h-8 rounded-md border bg-card px-2 shadow-xs';
</script>

<Halaman judul="Impor nilai" keterangan="Tempel data dari Excel, lalu nilai dicocokkan per NIM. Titik dan koma sama-sama dibaca sebagai desimal; nilai dibulatkan ke 2 desimal.">
	<div class="grid max-w-5xl gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
		<section class="grid content-start gap-2">
			<h2 class="judul-bagian">1. Tempel data</h2>
			<Textarea bind:value={teks} rows={14} class="font-mono text-xs" placeholder="Salin kolom-kolom dari Excel (termasuk kolom NIM dan nilai), lalu tempel di sini." disabled={kelas.terkunci} />
			{#if values.length}
				<p class="text-muted-foreground text-xs">{values.length} baris × {values[0].length} kolom.</p>
			{/if}
		</section>

		{#if info && hasil}
			<section class="grid content-start gap-3">
				<h2 class="judul-bagian">2. Atur impor</h2>
				<div class="grid grid-cols-[8rem_1fr] items-center gap-x-3 gap-y-2">
					<span class="text-muted-foreground">Kolom NIM</span>
					<select class={sel} bind:value={kolomNim}>
						{#each info.kolom as k (k.index)}<option value={k.index}>{k.huruf}{adaHeader && k.judul ? ` — ${k.judul}` : ''} ({k.cocokNIM} cocok)</option>{/each}
					</select>
					<span class="text-muted-foreground">Kolom nilai</span>
					<select class={sel} bind:value={kolomNilai}>
						{#each info.kolom as k (k.index)}<option value={k.index}>{k.huruf}{adaHeader && k.judul ? ` — ${k.judul}` : ''}{k.contoh.length ? ` (${k.contoh.join(', ')})` : ''}</option>{/each}
					</select>
					<span class="text-muted-foreground">Baris judul</span>
					<label class="flex items-center gap-2"><Checkbox bind:checked={adaHeader} /> Baris pertama berisi judul kolom</label>
					<span class="text-muted-foreground">Skala</span>
					<select class={sel} bind:value={skala}>
						<option value="auto">Otomatis (0–10 bila semua nilai ≤ 10)</option>
						<option value="100">0–100</option>
						<option value="10">0–10 (dikali 10)</option>
					</select>
					<span class="text-muted-foreground">Tujuan</span>
					<select class={sel} bind:value={target}>
						{#each info.targets as t (t.label)}<option value={t.label}>{t.label}</option>{/each}
						<option value={BARU}>Komponen nilai baru…</option>
					</select>
					{#if target === BARU}
						<span class="text-muted-foreground">Nama komponen</span>
						<Input bind:value={namaBaru} maxlength={100} />
					{:else}
						<span></span>
						<label class="flex items-center gap-2"><Checkbox bind:checked={timpa} /> Timpa nilai yang sudah ada</label>
					{/if}
				</div>

				<h2 class="judul-bagian mt-2">3. Pratinjau</h2>
				<div class="panel p-3 text-[13px] leading-relaxed">
					<p><span class="font-semibold">{hasil.cocok}</span> nilai siap diimpor, skala 0–{hasil.skala}.</p>
					{#if hasil.contoh.length}
						<p class="text-muted-foreground">Contoh: {hasil.contoh.map((c) => `${c.nim}: ${c.asli} → ${formatNilai(c.hasil)}`).join('; ')}</p>
					{/if}
					{#if hasil.akanDitimpa && !opsi.targetBaru}
						<p>{hasil.akanDitimpa} nilai yang sudah ada akan {timpa ? 'ditimpa' : 'dilewati'}.</p>
					{/if}
					{#if hasil.tidakTerdaftar.length}
						<p class="text-destructive">NIM tidak terdaftar ({hasil.tidakTerdaftar.length}): {hasil.tidakTerdaftar.slice(0, 10).map((x) => `${x.nim} (baris ${x.baris})`).join(', ')}{hasil.tidakTerdaftar.length > 10 ? ', …' : ''}</p>
					{/if}
					{#if hasil.ganda.length}
						<p class="text-destructive">NIM ganda, dipakai yang pertama ({hasil.ganda.length}): {hasil.ganda.slice(0, 10).map((x) => `${x.nim} (baris ${x.baris})`).join(', ')}</p>
					{/if}
					{#if hasil.tidakValid.length}
						<p class="text-destructive">Tidak valid ({hasil.tidakValid.length}): {hasil.tidakValid.slice(0, 10).map((x) => `baris ${x.baris} ${x.nim} "${x.nilai}" ${x.alasan}`).join('; ')}</p>
					{/if}
					{#if hasil.tanpaNilai.length}
						<p class="text-muted-foreground">Mahasiswa tanpa nilai ({hasil.tanpaNilai.length}): {hasil.tanpaNilai.slice(0, 10).map((x) => x.nim).join(', ')}{hasil.tanpaNilai.length > 10 ? ', …' : ''}</p>
					{/if}
				</div>
				<div>
					<Button onclick={jalankan} disabled={kelas.terkunci || hasil.cocok === 0}>Impor {hasil.cocok} nilai</Button>
				</div>
			</section>
		{/if}
	</div>
</Halaman>
