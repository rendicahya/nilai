<script lang="ts">
	import Halaman from '$lib/components/Halaman.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Textarea } from '$lib/components/ui/textarea';
	import * as Dialog from '$lib/components/ui/dialog';
	import { appState } from '$lib/store.svelte';
	import { hapusMahasiswa, idBaru, nimGanda, parseDaftarMahasiswa } from '$lib/domain/kelas';
	import { normalisasiNIM } from '$lib/domain/impor';
	import { konfirmasi } from '$lib/konfirmasi.svelte';
	import { toast } from 'svelte-sonner';
	import type { Kelas } from '$lib/domain/types';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Plus from '@lucide/svelte/icons/plus';
	import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
	import ArrowRightLeft from '@lucide/svelte/icons/arrow-right-left';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import PindahMahasiswa from '$lib/components/PindahMahasiswa.svelte';

	let { kelas }: { kelas: Kelas } = $props();

	/** Mahasiswa yang dicentang (id). Id yang sudah tidak ada di kelas diabaikan. */
	let pilihan = $state<Set<string>>(new Set());
	const terpilih = $derived(kelas.mahasiswa.filter((m) => pilihan.has(m.id)).map((m) => m.id));
	const semuaTerpilih = $derived(kelas.mahasiswa.length > 0 && terpilih.length === kelas.mahasiswa.length);
	let bukaPindah = $state(false);
	let idPindah = $state<string[]>([]);

	function centang(id: string, v: boolean) {
		const s = new Set(pilihan);
		if (v) s.add(id);
		else s.delete(id);
		pilihan = s;
	}

	function centangSemua(v: boolean) {
		pilihan = v ? new Set(kelas.mahasiswa.map((m) => m.id)) : new Set();
	}

	async function hapusTerpilih() {
		const ids = terpilih;
		if (!ids.length) return;
		const ok = await konfirmasi({
			judul: `Hapus ${ids.length} mahasiswa`,
			pesan: 'Semua nilai mahasiswa ini di semua komponen ikut terhapus.',
			tombol: 'Hapus',
			bahaya: true
		});
		if (!ok) return;
		if (appState.ubah((k) => hapusMahasiswa(k, ids))) {
			pilihan = new Set();
			toast.success(`${ids.length} mahasiswa dihapus.`);
		}
	}

	function mulaiPindah() {
		idPindah = terpilih;
		bukaPindah = true;
	}

	const ganda = $derived(nimGanda(kelas));
	// Asisten praktikum hanya melihat daftar mahasiswa; dosen yang mengelolanya
	const kunci = $derived(kelas.terkunci || appState.peran === 'asisten');
	// Kolom nama selebar nama terpanjang (minimal 32 karakter), supaya tidak terpotong di dalam input.
	const lebarNama = $derived(Math.max(32, ...kelas.mahasiswa.map((m) => m.nama.length)) * 1.1 + 2);
	let bukaTempel = $state(false);
	let teksTempel = $state('');
	const pratinjau = $derived(parseDaftarMahasiswa(teksTempel));

	function tambahBaris(n = 1) {
		appState.ubah((k) => {
			for (let i = 0; i < n; i++) k.mahasiswa.push({ id: idBaru(), nim: '', nama: '' });
		});
		// Fokus ke NIM baris baru
		queueMicrotask(() => {
			const el = document.querySelector<HTMLInputElement>(`input[data-mhs="nim"][data-baris="${kelas.mahasiswa.length - 1}"]`);
			el?.focus();
		});
	}

	function simpanTempel() {
		const baris = pratinjau;
		if (!baris.length) return;
		const ada = new Set(kelas.mahasiswa.map((m) => normalisasiNIM(m.nim)));
		let tambah = 0;
		let lewat = 0;
		appState.ubah((k) => {
			for (const b of baris) {
				if (ada.has(normalisasiNIM(b.nim))) {
					lewat++;
					continue;
				}
				ada.add(normalisasiNIM(b.nim));
				k.mahasiswa.push({ id: idBaru(), nim: b.nim, nama: b.nama });
				tambah++;
			}
		});
		toast.success(`${tambah} mahasiswa ditambahkan${lewat ? `, ${lewat} dilewati karena NIM sudah ada` : ''}.`);
		bukaTempel = false;
		teksTempel = '';
	}

	async function hapus(i: number) {
		const m = kelas.mahasiswa[i];
		const adaNilai = m.nim || m.nama;
		if (adaNilai) {
			const ok = await konfirmasi({
				judul: 'Hapus mahasiswa',
				pesan: `${m.nim} ${m.nama}\nSemua nilai mahasiswa ini di semua komponen ikut terhapus.`,
				tombol: 'Hapus',
				bahaya: true
			});
			if (!ok) return;
		}
		appState.ubah((k) => hapusMahasiswa(k, [m.id]));
	}

	function ubahSel(i: number, field: 'nim' | 'nama', v: string) {
		const nilai = field === 'nim' ? v.trim().replace(/^'/, '') : v.trim();
		if (kelas.mahasiswa[i][field] === nilai) return;
		appState.ubah((k) => (k.mahasiswa[i][field] = nilai));
	}

	function tombol(e: KeyboardEvent, i: number, field: string) {
		if (e.key !== 'Enter' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
		e.preventDefault();
		const arah = e.key === 'ArrowUp' ? -1 : 1;
		(e.currentTarget as HTMLInputElement).blur();
		if (e.key === 'Enter' && i === kelas.mahasiswa.length - 1 && field === 'nama' && !kunci) {
			tambahBaris();
			return;
		}
		document.querySelector<HTMLInputElement>(`input[data-mhs="${field}"][data-baris="${i + arah}"]`)?.focus();
	}
</script>

<Halaman judul="Mahasiswa">
	{#snippet aksi()}
		{#if terpilih.length && !kunci}
			<span class="text-muted-foreground text-sm">{terpilih.length} dipilih</span>
			<Button variant="outline" onclick={mulaiPindah}><ArrowRightLeft /> Pindahkan ke kelas lain</Button>
			<Button variant="outline" class="text-destructive" onclick={hapusTerpilih}><Trash /> Hapus</Button>
		{/if}
		<Button variant="outline" disabled={kunci} onclick={() => (bukaTempel = true)}><ClipboardPaste /> Tempel dari Excel</Button>
		<Button disabled={kunci} onclick={() => tambahBaris()}><Plus /> Tambah mahasiswa</Button>
	{/snippet}

	<div class="inline-block max-w-full overflow-auto panel">
		<table class="grid-table">
			<thead>
				<tr>
					{#if !kunci}
						<th class="w-8 p-0! text-center">
							<Checkbox
								checked={semuaTerpilih}
								indeterminate={terpilih.length > 0 && !semuaTerpilih}
								disabled={!kelas.mahasiswa.length}
								aria-label="Pilih semua"
								onCheckedChange={(v) => centangSemua(v === true)}
							/>
						</th>
					{/if}
					<th class="num w-12">No.</th>
					<th class="w-40">NIM</th>
					<th style="min-width: {lebarNama}ch">Nama</th>
					<th class="w-8"></th>
				</tr>
			</thead>
			<tbody>
				{#each kelas.mahasiswa as m, i (m.id)}
					{@const dobel = ganda.has(normalisasiNIM(m.nim))}
					<tr class={pilihan.has(m.id) ? 'bg-muted/60' : ''}>
						{#if !kunci}
							<td class="p-0! text-center">
								<Checkbox checked={pilihan.has(m.id)} aria-label="Pilih {m.nama || m.nim}" onCheckedChange={(v) => centang(m.id, v === true)} />
							</td>
						{/if}
						<td class="num text-muted-foreground">{i + 1}</td>
						<td class="cell-input {dobel ? 'bg-destructive/10' : ''}" title={dobel ? 'NIM ganda' : ''}>
							<input
								class="h-7 w-full bg-transparent px-2 font-mono outline-none focus:ring-2 focus:ring-ring focus:ring-inset {dobel ? 'text-destructive' : ''}"
								value={m.nim}
								disabled={kunci}
								data-mhs="nim"
								data-baris={i}
								onchange={(e) => ubahSel(i, 'nim', e.currentTarget.value)}
								onkeydown={(e) => tombol(e, i, 'nim')}
							/>
						</td>
						<td class="cell-input">
							<input
								class="h-7 w-full bg-transparent px-2 outline-none focus:ring-2 focus:ring-ring focus:ring-inset"
								value={m.nama}
								disabled={kunci}
								data-mhs="nama"
								data-baris={i}
								onchange={(e) => ubahSel(i, 'nama', e.currentTarget.value)}
								onkeydown={(e) => tombol(e, i, 'nama')}
							/>
						</td>
						<td class="p-0!">
							<Button variant="ghost" size="icon-sm" title="Hapus mahasiswa" disabled={kunci} onclick={() => hapus(i)}><Trash /></Button>
						</td>
					</tr>
				{:else}
					<tr>
						<td colspan="5" class="text-muted-foreground px-4 py-8 text-center">
							Belum ada mahasiswa. Tempel daftar NIM dan nama dari Excel, atau tambah satu per satu.
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</Halaman>

<PindahMahasiswa bind:open={bukaPindah} ids={idPindah} onselesai={() => (pilihan = new Set())} />

<Dialog.Root bind:open={bukaTempel}>
	<Dialog.Content class="sm:max-w-xl">
		<Dialog.Header>
			<Dialog.Title>Tempel daftar mahasiswa</Dialog.Title>
			<Dialog.Description>
				Salin kolom NIM dan Nama dari Excel atau SIAKAD, lalu tempel di bawah. Kolom No. di depan dan baris judul diabaikan.
				NIM yang sudah ada dilewati.
			</Dialog.Description>
		</Dialog.Header>
		<Textarea bind:value={teksTempel} rows={10} class="font-mono text-xs" placeholder={'215150200111001\tAna Putri\n215150200111002\tBudi Santoso'} />
		<p class="text-muted-foreground text-xs">{pratinjau.length} baris terbaca{pratinjau.length ? `, contoh: ${pratinjau[0].nim} — ${pratinjau[0].nama}` : ''}</p>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (bukaTempel = false)}>Batal</Button>
			<Button disabled={!pratinjau.length} onclick={simpanTempel}>Tambahkan {pratinjau.length || ''} mahasiswa</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
