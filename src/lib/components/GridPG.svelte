<script lang="ts">
	import RemedialTd from './RemedialTd.svelte';
	import * as Tabs from '$lib/components/ui/tabs';
	import { appState } from '$lib/store.svelte';
	import { judulNilai } from '$lib/domain/kelas';
	import { errorPG, formatNilai, nilaiPG } from '$lib/domain/nilai';
	import { warnaNilai } from '$lib/warna';
	import type { Kelas, KomponenPG } from '$lib/domain/types';

	let { kelas, komponen }: { kelas: Kelas; komponen: KomponenPG } = $props();
	const kunci = $derived(kelas.terkunci);
	const soal = $derived(Array.from({ length: komponen.jumlahSoal }, (_, i) => i));
	let tab = $state('jawaban');

	function ubahPG(fn: (k: KomponenPG) => void) {
		const id = komponen.id;
		appState.ubah((kl) => {
			const k = kl.komponen.find((x) => x.id === id);
			if (k?.jenis === 'pg') fn(k);
		});
	}

	const bersih = (s: string) => s.trim().toUpperCase().slice(0, 3);

	function setJawab(baris: number, q: number, v: string) {
		const mid = kelas.mahasiswa[baris]?.id;
		if (!mid) return;
		ubahPG((k) => {
			const j = (k.jawaban[mid] ??= { kode: '', jawab: [] });
			while (j.jawab.length < k.jumlahSoal) j.jawab.push('');
			j.jawab[q] = bersih(v);
		});
	}

	function setKode(mid: string, kode: string) {
		ubahPG((k) => {
			const j = (k.jawaban[mid] ??= { kode: '', jawab: Array(k.jumlahSoal).fill('') });
			j.kode = kode;
		});
	}

	function setKunci(kode: string, q: number, v: string) {
		ubahPG((k) => {
			const row = (k.kunci[kode] ??= Array(k.jumlahSoal).fill(''));
			row[q] = bersih(v);
		});
	}

	function fokus(grid: string, r: number, c: number) {
		const el = document.querySelector<HTMLInputElement>(`input[data-pg="${grid}"][data-r="${r}"][data-c="${c}"]`);
		el?.focus();
		el?.select();
	}

	function tombol(e: KeyboardEvent, grid: string, r: number, c: number) {
		const arah: Record<string, [number, number]> = { ArrowDown: [1, 0], Enter: [1, 0], ArrowUp: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
		const d = arah[e.key];
		if (!d) return;
		e.preventDefault();
		fokus(grid, r + d[0], c + d[1]);
	}

	/** Mengetik satu huruf langsung pindah ke soal berikutnya. */
	function ketik(e: Event, grid: string, r: number, c: number, simpan: (v: string) => void) {
		const el = e.currentTarget as HTMLInputElement;
		simpan(el.value);
		if (el.value.trim().length === 1) fokus(grid, r, c + 1);
	}

	/** Menempel blok jawaban dari Excel: baris = mahasiswa/kode, kolom = soal. */
	function tempel(e: ClipboardEvent, grid: string, r: number, c: number) {
		const t = e.clipboardData?.getData('text') ?? '';
		if (!/[\t\r\n]/.test(t.trim())) return;
		e.preventDefault();
		const rows = t.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n').map((x) => x.split('\t'));
		ubahPG((k) => {
			rows.forEach((row, dr) => {
				row.forEach((v, dc) => {
					const q = c + dc;
					if (q >= k.jumlahSoal) return;
					if (grid === 'jawab') {
						const mid = kelas.mahasiswa[r + dr]?.id;
						if (!mid) return;
						const j = (k.jawaban[mid] ??= { kode: '', jawab: [] });
						while (j.jawab.length < k.jumlahSoal) j.jawab.push('');
						j.jawab[q] = bersih(v);
					} else {
						const kode = k.kode[r + dr];
						if (!kode) return;
						(k.kunci[kode] ??= Array(k.jumlahSoal).fill(''))[q] = bersih(v);
					}
				});
			});
		});
	}

	const selKelas = 'h-7 w-8 bg-transparent text-center font-mono uppercase outline-none focus:bg-accent/60 focus:ring-2 focus:ring-ring focus:ring-inset';
</script>

<Tabs.Root bind:value={tab}>
	<Tabs.List>
		<Tabs.Trigger value="jawaban">Jawaban</Tabs.Trigger>
		<Tabs.Trigger value="kunci">Kunci</Tabs.Trigger>
	</Tabs.List>

	<Tabs.Content value="jawaban">
		<div class="inline-block max-w-full overflow-auto border bg-card">
			<table class="grid-table">
				<thead>
					<tr>
						<th class="num">No.</th>
						<th>NIM</th>
						<th class="min-w-56">Nama</th>
						<th>Kode</th>
						{#each soal as q (q)}<th class="num px-1! text-center">{q + 1}</th>{/each}
						<th class="num">{judulNilai(komponen)}</th>
						{#if komponen.remedial}
							<th class="num border-l-2">Remedial</th>
							<th class="num">Nilai Akhir</th>
						{/if}
					</tr>
				</thead>
				<tbody>
					{#each kelas.mahasiswa as m, i (m.id)}
						{@const j = komponen.jawaban[m.id]}
						{@const v = nilaiPG(komponen, m.id)}
						{@const err = errorPG(komponen, m.id)}
						<tr>
							<td class="num text-muted-foreground">{i + 1}</td>
							<td class="font-mono">{m.nim}</td>
							<td>{m.nama}</td>
							<td class="p-0!">
								<select
									class="h-7 bg-transparent px-1 font-mono outline-none focus:ring-2 focus:ring-ring focus:ring-inset"
									value={j?.kode ?? ''}
									disabled={kunci}
									onchange={(e) => setKode(m.id, e.currentTarget.value)}
								>
									<option value=""></option>
									{#each komponen.kode as kd (kd)}<option value={kd}>{kd}</option>{/each}
								</select>
							</td>
							{#each soal as q (q)}
								<td class="p-0!">
									<input
										class={selKelas}
										value={j?.jawab[q] ?? ''}
										maxlength={3}
										disabled={kunci}
										data-pg="jawab"
										data-r={i}
										data-c={q}
										oninput={(e) => ketik(e, 'jawab', i, q, (val) => setJawab(i, q, val))}
										onkeydown={(e) => tombol(e, 'jawab', i, q)}
										onpaste={(e) => tempel(e, 'jawab', i, q)}
										onfocus={(e) => e.currentTarget.select()}
									/>
								</td>
							{/each}
							<td class="num font-semibold {err ? 'text-destructive' : ''}" style={warnaNilai(v)} title={err ?? ''}>
								{err ? '#N/A' : formatNilai(v)}
							</td>
							<RemedialTd {kelas} {komponen} {i} />
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="text-muted-foreground mt-2 text-xs">
			Ketik satu huruf untuk langsung pindah ke soal berikutnya. Blok jawaban dari Excel bisa ditempel sekaligus. Nilai kosong
			bila kode soal belum dipilih.
		</p>
	</Tabs.Content>

	<Tabs.Content value="kunci">
		<div class="inline-block max-w-full overflow-auto border bg-card">
			<table class="grid-table">
				<thead>
					<tr>
						<th>Kode Soal</th>
						{#each soal as q (q)}<th class="num px-1! text-center">{q + 1}</th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each komponen.kode as kd, r (kd)}
						<tr>
							<td class="font-mono font-medium">{kd}</td>
							{#each soal as q (q)}
								<td class="p-0!">
									<input
										class={selKelas}
										value={komponen.kunci[kd]?.[q] ?? ''}
										maxlength={3}
										disabled={kunci}
										data-pg="kunci"
										data-r={r}
										data-c={q}
										oninput={(e) => ketik(e, 'kunci', r, q, (val) => setKunci(kd, q, val))}
										onkeydown={(e) => tombol(e, 'kunci', r, q)}
										onpaste={(e) => tempel(e, 'kunci', r, q)}
										onfocus={(e) => e.currentTarget.select()}
									/>
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="text-muted-foreground mt-2 text-xs">Jawaban dibandingkan tanpa membedakan huruf besar dan kecil.</p>
	</Tabs.Content>
</Tabs.Root>
