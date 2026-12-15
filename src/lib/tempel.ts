// Menempel satu kolom nilai dari Excel mulai baris tertentu.
import { toast } from 'svelte-sonner';
import { parseNilai } from './domain/impor';
import { appState } from './store.svelte';
import type { Kelas, PetaNilai } from './domain/types';

export type TujuanKolom = { jenis: 'nilai' } | { jenis: 'sub'; subId: string } | { jenis: 'remedial' };

export function tempelKolom(kelas: Kelas, komponenId: string, tujuan: TujuanKolom, mulai: number, teks: string[]) {
	const hasil: (number | undefined)[] = [];
	let salah = 0;
	for (const t of teks) {
		if (t === '') {
			hasil.push(undefined);
			continue;
		}
		const n = parseNilai(t);
		if (n === null || n < 0 || n > 100) {
			salah++;
			hasil.push(undefined);
		} else hasil.push(Math.round(n * 100) / 100);
	}
	let ditulis = 0;
	appState.ubah((k) => {
		const komp = k.komponen.find((x) => x.id === komponenId);
		if (!komp) return;
		let peta: PetaNilai | undefined;
		if (tujuan.jenis === 'remedial') peta = komp.remedial?.nilai;
		else if (komp.jenis === 'biasa') peta = tujuan.jenis === 'sub' ? (komp.nilaiSub[tujuan.subId] ??= {}) : komp.nilai;
		if (!peta) return;
		hasil.forEach((v, j) => {
			const m = k.mahasiswa[mulai + j];
			if (!m) return;
			if (v === undefined) delete peta[m.id];
			else peta[m.id] = v;
			ditulis++;
		});
	});
	const lebih = Math.max(0, mulai + teks.length - kelas.mahasiswa.length);
	toast.success(
		`${ditulis} sel ditempel` + (salah ? `, ${salah} bukan angka 0–100 (dikosongkan)` : '') + (lebih ? `, ${lebih} baris melebihi daftar` : '') + '.'
	);
}
