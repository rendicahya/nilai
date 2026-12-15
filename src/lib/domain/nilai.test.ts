import { describe, expect, it } from 'vitest';
import {
	GRADE_DATA,
	hitungDistribusi,
	hitungRekap,
	ikutRekap,
	nilaiHuruf,
	nilaiKomponen,
	nilaiPG,
	nilaiTugas,
	statistik,
	bobotLengkap
} from './nilai';
import { kelasBaru, komponenBiasa, komponenPG, komponenTugas, tambahSub, salinStruktur, periksaData, parseDaftarMahasiswa } from './kelas';
import { analisaImpor, infoImpor, normalisasiNIM, parseNilai, parseTempelan, tulisImpor } from './impor';

function kelasContoh() {
	const k = kelasBaru('Uji');
	k.mahasiswa = [
		{ id: 'a', nim: '001', nama: 'Ana' },
		{ id: 'b', nim: '002', nama: 'Budi' },
		{ id: 'c', nim: '003', nama: 'Cici' }
	];
	return k;
}

describe('nilai huruf (CONFIG.GRADE_DATA, MATCH tipe 1)', () => {
	it.each([
		[100, 'A'], [80, 'A'], [79.99, 'B+'], [75, 'B+'], [74.9, 'B'], [69, 'B'], [68.99, 'C+'],
		[60, 'C+'], [59, 'C'], [55, 'C'], [54, 'D+'], [50, 'D+'], [49.99, 'D'], [44, 'D'], [43.99, 'E'], [0, 'E']
	])('%d → %s', (v, h) => expect(nilaiHuruf(v, GRADE_DATA)).toBe(h));
});

describe('komponen biasa', () => {
	it('tanpa subkomponen memakai kolom Nilai', () => {
		const k = komponenBiasa('UTS');
		k.nilai.a = 70;
		expect(nilaiKomponen(k, 'a')).toBe(70);
		expect(nilaiKomponen(k, 'b')).toBeNull();
	});
	it('subkomponen: jumlah / banyak sub, kosong = 0, semua kosong = ""', () => {
		const k = komponenBiasa('Tugas', ['T1', 'T2', 'T3']);
		k.nilaiSub[k.sub[0].id].a = 90;
		k.nilaiSub[k.sub[1].id].a = 60;
		expect(nilaiKomponen(k, 'a')).toBe(50);
		expect(nilaiKomponen(k, 'b')).toBeNull();
	});
	it('nilai lama dipindah ke subkomponen pertama', () => {
		const k = komponenBiasa('Kuis');
		k.nilai.a = 80;
		tambahSub(k, ['Kuis 2'], 'Kuis 1');
		expect(k.sub.map((s) => s.nama)).toEqual(['Kuis 1', 'Kuis 2']);
		expect(nilaiKomponen(k, 'a')).toBe(40);
	});
});

describe('remedial (rumusRemedial_)', () => {
	it('terbaik = MAX(N(awal), remedial); remedial kosong = awal', () => {
		const k = komponenBiasa('UTS');
		k.nilai = { a: 50, b: 80 };
		k.remedial = { mode: 'terbaik', nilai: { a: 70, b: 60, c: 65 } };
		expect(nilaiKomponen(k, 'a')).toBe(70);
		expect(nilaiKomponen(k, 'b')).toBe(80);
		expect(nilaiKomponen(k, 'c')).toBe(65);
		k.remedial.nilai = {};
		expect(nilaiKomponen(k, 'a')).toBe(50);
		expect(nilaiKomponen(k, 'c')).toBeNull();
	});
	it('rata = (N(awal)+remedial)/2', () => {
		const k = komponenBiasa('UTS');
		k.nilai = { a: 50 };
		k.remedial = { mode: 'rata', nilai: { a: 70, c: 60 } };
		expect(nilaiKomponen(k, 'a')).toBe(60);
		expect(nilaiKomponen(k, 'c')).toBe(30);
	});
});

describe('komponen tugas (rumusPengumpulan_)', () => {
	it('default tercentang = ya; tidak + (ya-tidak)*centang/n', () => {
		const k = komponenTugas('Tugas', ['T1', 'T2', 'T3', 'T4']);
		expect(nilaiTugas(k, 'a')).toBe(100);
		k.centang[k.tugas[0].id] = { a: false };
		expect(nilaiTugas(k, 'a')).toBe(75);
		k.tidak = 40;
		expect(nilaiTugas(k, 'a')).toBe(85);
	});
});

describe('pilihan ganda', () => {
	it('benar × 100 / jumlah soal, tidak peka huruf besar', () => {
		const k = komponenPG('UAS', 4, ['A', 'B']);
		k.kunci.A = ['a', 'b', 'c', 'd'];
		k.kunci.B = ['d', 'c', 'b', 'a'];
		k.jawaban.a = { kode: 'A', jawab: ['A', 'B', 'x', 'D'] };
		k.jawaban.b = { kode: 'B', jawab: ['d', 'c', 'b', 'a'] };
		k.jawaban.c = { kode: '', jawab: ['a'] };
		expect(nilaiPG(k, 'a')).toBe(75);
		expect(nilaiPG(k, 'b')).toBe(100);
		expect(nilaiPG(k, 'c')).toBeNull();
	});
});

describe('rekap', () => {
	it('nilai akhir = Σ(nilai×bobot)/100 + adjust, dibatasi 0–100; kosong = 0', () => {
		const kelas = kelasContoh();
		const uts = komponenBiasa('UTS');
		const uas = komponenBiasa('UAS');
		uts.nilai = { a: 80, b: 60 };
		uas.nilai = { a: 90, b: 40, c: 100 };
		kelas.komponen = [uts, uas];
		kelas.rekap.bobot = { [uts.id]: 40, [uas.id]: 60 };
		const r = hitungRekap(kelas);
		expect(r.baris.map((b) => b.akhir)).toEqual([86, 48, 60]);
		expect(r.baris.map((b) => b.huruf)).toEqual(['A', 'D', 'C+']);
		expect(r.lengkap).toBe(true);

		kelas.rekap.adjust = { [uts.id]: 30, akhir: 5 };
		const r2 = hitungRekap(kelas);
		// UTS a: min(100, 80+30)=100 → 40 + 54 + 5 = 99
		expect(r2.baris[0].nilai[0]).toBe(100);
		expect(r2.baris[0].akhir).toBe(99);
	});
	it('komponen berawalan # tidak ikut kecuali dicentang', () => {
		const kelas = kelasContoh();
		const k = komponenBiasa('#Latihan');
		kelas.komponen = [k];
		expect(ikutRekap(k, kelas.rekap)).toBe(false);
		kelas.rekap.urutan = [k.id];
		expect(ikutRekap(k, kelas.rekap)).toBe(true);
	});
	it('bobot total dibulatkan 2 desimal', () => {
		expect(bobotLengkap(33.333 + 33.333 + 33.334)).toBe(true);
		expect(bobotLengkap(99.9)).toBe(false);
	});
	it('statistik memakai simpangan baku sampel', () => {
		const s = statistik([2, 4, 4, 4, 5, 5, 7, 9]);
		expect(s.rata).toBe(5);
		expect(s.median).toBe(4.5);
		expect(s.stdev).toBeCloseTo(2.13809, 4);
		expect(statistik([5]).stdev).toBeNull();
	});
	it('distribusi: lulus >= min batas lulus', () => {
		const kelas = kelasContoh();
		const k = komponenBiasa('UAS');
		k.nilai = { a: 85, b: 44, c: 43 };
		kelas.komponen = [k];
		kelas.rekap.bobot = { [k.id]: 100 };
		const d = hitungDistribusi(kelas, hitungRekap(kelas));
		expect(d.ringkasan.lulus).toBe(2);
		expect(d.ringkasan.tidakLulus).toBe(1);
		expect(d.perHuruf.find((h) => h.huruf === 'A')!.jumlah).toBe(1);
		expect(d.perKomponen.at(-1)!.huruf).toMatchObject({ A: 1, D: 1, E: 1 });
		expect(d.sebaran[4].jumlah).toBe(2);
	});
});

describe('impor', () => {
	it('normalisasi NIM dan parse nilai', () => {
		expect(normalisasiNIM(" '21 5150 ")).toBe('215150');
		expect(parseNilai('7,25')).toBe(7.25);
		expect(parseNilai('7.25')).toBe(7.25);
		expect(parseNilai('abc')).toBeNull();
	});
	it('menebak kolom, skala 0–10 otomatis, temuan', () => {
		const kelas = kelasContoh();
		const uts = komponenBiasa('UTS');
		uts.nilai = { a: 50 };
		kelas.komponen = [uts];
		const v = parseTempelan('Nama\tNIM\tNilai\r\nAna\t001\t8,5\nX\t999\t7\nBudi\t002\tabc\nAna\t001\t9\n');
		const info = infoImpor(kelas, v);
		expect(info.adaHeader).toBe(true);
		expect(info.tebakNim).toBe(1);
		expect(info.tebakNilai).toBe(2);
		const a = analisaImpor(kelas, v, { kolomNim: 1, kolomNilai: 2, adaHeader: true, skala: 'auto', target: 'UTS', targetBaru: false, timpa: true });
		expect(a.skala).toBe('10');
		expect(a.nilai[0]).toBe(85);
		expect(a.tidakTerdaftar).toHaveLength(1);
		expect(a.ganda).toHaveLength(1);
		expect(a.tidakValid).toHaveLength(1);
		expect(a.akanDitimpa).toBe(1);
		expect(tulisImpor(kelas, uts.nilai, a.nilai, false)).toEqual({ ditulis: 0, dilewati: 1 });
		expect(tulisImpor(kelas, uts.nilai, a.nilai, true)).toEqual({ ditulis: 1, dilewati: 0 });
		expect(uts.nilai.a).toBe(85);
	});
});

describe('kelas', () => {
	it('salin struktur mengosongkan nilai', () => {
		const kelas = kelasContoh();
		const k = komponenTugas('T', ['T1']);
		k.centang[k.tugas[0].id] = { a: false };
		kelas.komponen = [k];
		kelas.rekap.bobot = { [k.id]: 100 };
		const s = salinStruktur(kelas, { nama: 'Baru', pertahankanMahasiswa: false, pertahankanKunci: true });
		expect(s.mahasiswa).toHaveLength(0);
		expect((s.komponen[0] as typeof k).centang).toEqual({});
		expect(s.rekap.bobot[k.id]).toBe(100);
		expect(s.id).not.toBe(kelas.id);
	});
	it('periksa data menemukan NIM ganda dan nilai kosong', () => {
		const kelas = kelasContoh();
		kelas.mahasiswa[2].nim = '001';
		kelas.komponen = [komponenBiasa('UTS')];
		const t = periksaData(kelas).map((x) => x.pesan);
		expect(t.some((p) => p.includes('NIM 001 ganda'))).toBe(true);
		expect(t.some((p) => p.includes('belum diisi'))).toBe(true);
	});
	it('parse daftar mahasiswa dari tempelan', () => {
		expect(parseDaftarMahasiswa('No\tNIM\tNama\n1\t2151\tAna Putri\n2\t2152\tBudi\n2153;Cici')).toEqual([
			{ nim: '2151', nama: 'Ana Putri' },
			{ nim: '2152', nama: 'Budi' },
			{ nim: '2153', nama: 'Cici' }
		]);
	});
});
