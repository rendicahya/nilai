// Impor nilai dari data tempelan Excel, disalin dari getImporInfo/analisaImpor/jalankanImpor di Code.gs.
import { PEMISAH_SUB } from './nilai';
import type { Kelas, Komponen, PetaNilai } from './types';

export function normalisasiNIM(v: unknown): string {
	if (v === null || v === undefined) return '';
	if (typeof v === 'number') return Number.isInteger(v) ? v.toFixed(0) : String(v);
	return String(v).trim().replace(/^'/, '').replace(/\s+/g, '').toUpperCase();
}

/** Titik dan koma sama-sama dianggap pemisah desimal. */
export function parseNilai(v: unknown): number | null {
	if (typeof v === 'number') return Number.isFinite(v) ? v : null;
	if (v === null || v === undefined) return null;
	const s = String(v).trim().replace(/\s+/g, '');
	if (!/^[-+]?(\d+([.,]\d*)?|[.,]\d+)$/.test(s)) return null;
	return parseFloat(s.replace(',', '.'));
}

/** Teks tempelan (tab antar kolom, baris baru antar baris) menjadi tabel persegi. */
export function parseTempelan(teks: string): string[][] {
	const baris = teks.replace(/\r\n?/g, '\n').split('\n');
	while (baris.length && baris[baris.length - 1].trim() === '') baris.pop();
	const tabel = baris.map((b) => b.split('\t').map((s) => s.trim()));
	const lebar = Math.max(0, ...tabel.map((r) => r.length));
	return tabel.map((r) => [...r, ...Array(lebar - r.length).fill('')]);
}

export function hurufKolom(i: number): string {
	let s = '';
	let n = i + 1;
	while (n > 0) {
		const m = (n - 1) % 26;
		s = String.fromCharCode(65 + m) + s;
		n = Math.floor((n - 1) / 26);
	}
	return s;
}

export interface TargetImpor {
	label: string;
	komponenId: string;
	/** "nilai" = kolom Nilai, "sub" = subkomponen, "remedial" = kolom Remedial */
	jenis: 'nilai' | 'sub' | 'remedial';
	subId?: string;
}

/** getImporTargets_: kolom Nilai, tiap subkomponen, dan kolom Remedial. PG dan tugas hanya Remedial-nya. */
export function targetImpor(kelas: Kelas): TargetImpor[] {
	const hasil: TargetImpor[] = [];
	for (const k of kelas.komponen) {
		if (k.jenis === 'biasa') {
			if (k.sub.length) {
				for (const s of k.sub) hasil.push({ label: k.nama + PEMISAH_SUB + s.nama, komponenId: k.id, jenis: 'sub', subId: s.id });
			} else hasil.push({ label: k.nama, komponenId: k.id, jenis: 'nilai' });
		}
		if (k.remedial) hasil.push({ label: k.nama + PEMISAH_SUB + 'Remedial', komponenId: k.id, jenis: 'remedial' });
	}
	return hasil;
}

/** Peta nilai yang menjadi tujuan impor (dibaca/ditulis). */
export function petaTarget(k: Komponen, t: TargetImpor): PetaNilai | null {
	if (t.jenis === 'remedial') return k.remedial?.nilai ?? null;
	if (k.jenis !== 'biasa') return null;
	if (t.jenis === 'sub') return t.subId ? (k.nilaiSub[t.subId] ??= {}) : null;
	return k.nilai;
}

export interface InfoKolom {
	index: number;
	huruf: string;
	judul: string;
	contoh: string[];
	cocokNIM: number;
}

export function infoImpor(kelas: Kelas, values: string[][]) {
	if (values.length === 0 || values[0].length === 0) throw new Error('Data tempelan kosong.');
	const numCols = values[0].length;
	const nimSet = new Set(kelas.mahasiswa.map((m) => normalisasiNIM(m.nim)).filter(Boolean));
	const baris1 = values[0];
	// Baris pertama dianggap judul bila tidak berisi NIM terdaftar dan ada sel teks non-angka
	const adaHeader = !baris1.some((c) => nimSet.has(normalisasiNIM(c))) && baris1.some((c) => c !== '' && parseNilai(c) === null);
	const dataRows = adaHeader ? values.slice(1) : values;

	const kolom: InfoKolom[] = Array.from({ length: numCols }, (_, c) => {
		const isi = dataRows.map((r) => r[c]).filter((v) => v !== '');
		return {
			index: c,
			huruf: hurufKolom(c),
			judul: String(baris1[c]),
			contoh: isi.slice(0, 3),
			cocokNIM: isi.filter((v) => nimSet.has(normalisasiNIM(v))).length
		};
	});
	const tebakNim = kolom.reduce((best, k) => (k.cocokNIM > best.cocokNIM ? k : best), kolom[0]).index;
	// Default kolom nilai: kolom paling kanan yang berisi data (selain kolom NIM)
	const terisi = kolom.filter((k) => k.index !== tebakNim && k.contoh.length > 0);
	const tebakNilai = terisi.length ? terisi[terisi.length - 1].index : tebakNim === numCols - 1 && numCols > 1 ? numCols - 2 : numCols - 1;
	return { kolom, adaHeader, tebakNim, tebakNilai, jumlahBaris: values.length, targets: targetImpor(kelas) };
}

export interface OpsiImpor {
	kolomNim: number;
	kolomNilai: number;
	adaHeader: boolean;
	skala: 'auto' | '100' | '10';
	target: string; // label TargetImpor, abaikan bila targetBaru
	targetBaru: boolean;
	timpa: boolean;
}

export interface Temuan {
	baris: number;
	nim: string;
	nilai?: string;
	alasan?: string;
}

export function analisaImpor(kelas: Kelas, values: string[][], opts: OpsiImpor) {
	const rows = opts.adaHeader ? values.slice(1) : values;
	const barisAwal = opts.adaHeader ? 2 : 1;
	const mhs = kelas.mahasiswa;
	const indexNIM = new Map<string, number>();
	mhs.forEach((m, i) => {
		const n = normalisasiNIM(m.nim);
		if (n && !indexNIM.has(n)) indexNIM.set(n, i);
	});

	const mentah: { baris: number; idx: number; asli: string; n: number }[] = [];
	const tidakTerdaftar: Temuan[] = [];
	const ganda: Temuan[] = [];
	const tidakValid: Temuan[] = [];
	const sudahAda = new Set<string>();

	rows.forEach((r, i) => {
		const baris = barisAwal + i;
		const nimAsli = r[opts.kolomNim] ?? '';
		const nilaiAsli = r[opts.kolomNilai] ?? '';
		const nim = normalisasiNIM(nimAsli);
		const nilaiKosong = nilaiAsli === '';
		if (!nim && nilaiKosong) return;
		if (!nim) return void tidakValid.push({ baris, nim: '', nilai: nilaiAsli, alasan: 'NIM kosong' });
		if (!indexNIM.has(nim)) return void tidakTerdaftar.push({ baris, nim: nimAsli });
		if (sudahAda.has(nim)) return void ganda.push({ baris, nim: nimAsli });
		sudahAda.add(nim);
		if (nilaiKosong) return;
		const n = parseNilai(nilaiAsli);
		if (n === null) return void tidakValid.push({ baris, nim: nimAsli, nilai: nilaiAsli, alasan: 'bukan angka' });
		mentah.push({ baris, idx: indexNIM.get(nim)!, asli: nilaiAsli, n });
	});

	const maks = mentah.reduce((m, x) => Math.max(m, x.n), -Infinity);
	const skala = opts.skala === 'auto' ? (mentah.length > 0 && maks <= 10 ? '10' : '100') : opts.skala;
	const faktor = skala === '10' ? 10 : 1;

	const nilai: (number | undefined)[] = new Array(mhs.length).fill(undefined);
	const contoh: { nim: string; asli: string; hasil: number }[] = [];
	for (const x of mentah) {
		const hasil = Math.round(x.n * faktor * 100) / 100;
		if (hasil < 0 || hasil > 100) {
			tidakValid.push({ baris: x.baris, nim: mhs[x.idx].nim, nilai: x.asli, alasan: `di luar rentang 0–${skala}` });
			continue;
		}
		nilai[x.idx] = hasil;
		if (contoh.length < 5) contoh.push({ nim: mhs[x.idx].nim, asli: x.asli, hasil });
	}

	let akanDitimpa = 0;
	if (!opts.targetBaru && opts.target) {
		const t = targetImpor(kelas).find((x) => x.label === opts.target);
		const k = t && kelas.komponen.find((x) => x.id === t.komponenId);
		const lama = t && k ? bacaPeta(k, t) : null;
		if (lama) nilai.forEach((v, i) => {
			const l = lama[mhs[i].id];
			if (v !== undefined && l !== undefined && l !== v) akanDitimpa++;
		});
	}

	const tanpaNilai = mhs.filter((m, i) => nilai[i] === undefined && m.nim).map((m) => ({ nim: m.nim, nama: m.nama }));
	return {
		nilai,
		skala,
		cocok: nilai.filter((v) => v !== undefined).length,
		contoh,
		tidakTerdaftar,
		ganda,
		tidakValid,
		tanpaNilai,
		akanDitimpa
	};
}

function bacaPeta(k: Komponen, t: TargetImpor): PetaNilai | null {
	if (t.jenis === 'remedial') return k.remedial?.nilai ?? null;
	if (k.jenis !== 'biasa') return null;
	if (t.jenis === 'sub') return (t.subId && k.nilaiSub[t.subId]) || {};
	return k.nilai;
}

/** Menulis hasil analisa ke peta tujuan. Mengembalikan jumlah ditulis dan dilewati. */
export function tulisImpor(kelas: Kelas, peta: PetaNilai, nilai: (number | undefined)[], timpa: boolean) {
	let ditulis = 0;
	let dilewati = 0;
	kelas.mahasiswa.forEach((m, i) => {
		const v = nilai[i];
		if (v === undefined) return;
		if (peta[m.id] !== undefined && !timpa) {
			dilewati++;
			return;
		}
		peta[m.id] = v;
		ditulis++;
	});
	return { ditulis, dilewati };
}
