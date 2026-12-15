<script lang="ts">
	import RemedialTd from './RemedialTd.svelte';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { Button } from '$lib/components/ui/button';
	import { appState } from '$lib/store.svelte';
	import { konfirmasi } from '$lib/konfirmasi.svelte';
	import { cekNamaSub, judulNilai } from '$lib/domain/kelas';
	import { formatNilai, nilaiTugas, tercentang } from '$lib/domain/nilai';
	import { warnaNilai } from '$lib/warna';
	import type { Kelas, KomponenTugas } from '$lib/domain/types';
	import { toast } from 'svelte-sonner';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	let { kelas, komponen }: { kelas: Kelas; komponen: KomponenTugas } = $props();
	const kunci = $derived(kelas.terkunci);

	function ubahTugas(fn: (k: KomponenTugas) => void) {
		const id = komponen.id;
		appState.ubah((kl) => {
			const k = kl.komponen.find((x) => x.id === id);
			if (k?.jenis === 'tugas') fn(k);
		});
	}

	function set(tugasId: string, mid: string, v: boolean) {
		ubahTugas((k) => {
			const c = (k.centang[tugasId] ??= {});
			// Tercentang adalah bawaan; cukup simpan yang tidak tercentang
			if (v) delete c[mid];
			else c[mid] = false;
		});
	}

	/** Centang semua / kosongkan semua untuk satu tugas, atau semua tugas bila tugasId null. */
	function aturKolom(tugasId: string | null, v: boolean) {
		const daftar = tugasId ? [tugasId] : komponen.tugas.map((t) => t.id);
		ubahTugas((k) => {
			for (const t of daftar) {
				if (v) k.centang[t] = {};
				else k.centang[t] = Object.fromEntries(kelas.mahasiswa.map((m) => [m.id, false]));
			}
		});
	}

	function gantiNama(tugasId: string, el: HTMLInputElement) {
		const baru = el.value.trim();
		const lama = komponen.tugas.find((t) => t.id === tugasId)!;
		if (baru === lama.nama) return;
		const err = cekNamaSub([baru], komponen.tugas.filter((t) => t.id !== tugasId).map((t) => t.nama));
		if (err) {
			toast.error(err);
			el.value = lama.nama;
			return;
		}
		ubahTugas((k) => (k.tugas.find((t) => t.id === tugasId)!.nama = baru));
	}

	async function hapus(tugasId: string, nama: string) {
		const ok = await konfirmasi({ judul: 'Hapus tugas', pesan: `Kolom "${nama}" beserta centangnya akan dihapus.`, tombol: 'Hapus', bahaya: true });
		if (!ok) return;
		ubahTugas((k) => {
			k.tugas = k.tugas.filter((t) => t.id !== tugasId);
			delete k.centang[tugasId];
		});
	}
</script>

<div class="mb-2 flex gap-1.5">
	<Button variant="outline" size="sm" disabled={kunci} onclick={() => aturKolom(null, true)}>Centang semua tugas</Button>
	<Button variant="outline" size="sm" disabled={kunci} onclick={() => aturKolom(null, false)}>Kosongkan semua tugas</Button>
</div>

<div class="inline-block max-w-full overflow-auto border bg-card">
	<table class="grid-table">
		<thead>
			<tr>
				<th class="num">No.</th>
				<th>NIM</th>
				<th class="min-w-56">Nama</th>
				{#each komponen.tugas as t (t.id)}
					<th class="p-0! text-center">
						<div class="flex items-center">
							<input
								class="h-7 w-20 min-w-0 flex-1 bg-transparent px-2 text-center font-medium outline-none focus:ring-2 focus:ring-ring focus:ring-inset"
								value={t.nama}
								disabled={kunci}
								onchange={(e) => gantiNama(t.id, e.currentTarget)}
							/>
							{#if !kunci}
								<DropdownMenu.Root>
									<DropdownMenu.Trigger>
										{#snippet child({ props })}
											<Button variant="ghost" size="icon-xs" title="Aksi kolom" {...props}><ChevronDown /></Button>
										{/snippet}
									</DropdownMenu.Trigger>
									<DropdownMenu.Content>
										<DropdownMenu.Item onclick={() => aturKolom(t.id, true)}>Centang semua</DropdownMenu.Item>
										<DropdownMenu.Item onclick={() => aturKolom(t.id, false)}>Kosongkan semua</DropdownMenu.Item>
										<DropdownMenu.Separator />
										<DropdownMenu.Item variant="destructive" onclick={() => hapus(t.id, t.nama)}>Hapus tugas</DropdownMenu.Item>
									</DropdownMenu.Content>
								</DropdownMenu.Root>
							{/if}
						</div>
					</th>
				{/each}
				<th class="num">{judulNilai(komponen)}</th>
				{#if komponen.remedial}
					<th class="num border-l-2">Remedial</th>
					<th class="num">Nilai Akhir</th>
				{/if}
			</tr>
		</thead>
		<tbody>
			{#each kelas.mahasiswa as m, i (m.id)}
				{@const v = nilaiTugas(komponen, m.id)}
				<tr>
					<td class="num text-muted-foreground">{i + 1}</td>
					<td class="font-mono">{m.nim}</td>
					<td>{m.nama}</td>
					{#each komponen.tugas as t (t.id)}
						<td class="text-center">
							<Checkbox
								checked={tercentang(komponen, t.id, m.id)}
								disabled={kunci}
								aria-label="{t.nama}, {m.nama}"
								onCheckedChange={(c) => set(t.id, m.id, c === true)}
							/>
						</td>
					{/each}
					<td class="num font-semibold" style={warnaNilai(v)}>{formatNilai(v)}</td>
					<RemedialTd {kelas} {komponen} {i} />
				</tr>
			{/each}
		</tbody>
	</table>
</div>
<p class="text-muted-foreground mt-2 text-xs">
	Tercentang = dikumpulkan ({komponen.ya}), kosong = tidak ({komponen.tidak}). Mahasiswa dan tugas baru otomatis tercentang.
</p>
