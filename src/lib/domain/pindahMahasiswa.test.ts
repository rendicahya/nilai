import { describe, expect, it } from 'vitest';
import { rencanaPindahMahasiswa } from './pindahMahasiswa';
import { kelasBaru, komponenBiasa, komponenTugas } from './kelas';
import type { KomponenBiasa, KomponenTugas } from './types';

function siapkan() {
	const a = kelasBaru('Web', 'B');
	a.mahasiswa = [
		{ id: 'm1', nim: '001', nama: 'Ana' },
		{ id: 'm2', nim: '002', nama: 'Budi' },
		{ id: 'm3', nim: '003', nama: 'Cici' }
	];
	const uts = komponenBiasa('UTS');
	uts.nilai = { m1: 80, m2: 70, m3: 90 };
	const kuis = komponenBiasa('Kuis', ['K1', 'K2']);
	kuis.nilaiSub[kuis.sub[0].id] = { m1: 60 };
	kuis.nilaiSub[kuis.sub[1].id] = { m1: 65 };
	const tugas = komponenTugas('Tugas', ['T1']);
	tugas.centang[tugas.tugas[0].id] = { m1: false };
	const proyek = komponenBiasa('Proyek');
	proyek.nilai = { m1: 99 };
	a.komponen = [uts, kuis, tugas, proyek];

	const b = kelasBaru('Web', 'A');
	b.mahasiswa = [{ id: 'x1', nim: '003', nama: 'Cici' }];
	const utsB = komponenBiasa('uts');
	utsB.nilai = { x1: 50 };
	const kuisB = komponenBiasa('Kuis', ['K1']);
	const tugasB = komponenTugas('Tugas', ['T1']);
	b.komponen = [utsB, kuisB, tugasB];
	return { a, b };
}

describe('pindah mahasiswa', () => {
	it('menambah mahasiswa baru beserta nilainya menurut nama komponen', () => {
		const { a, b } = siapkan();
		const r = rencanaPindahMahasiswa(a, b, ['m1']);
		expect(r.baru).toBe(1);
		expect(r.digabung).toBe(0);
		expect(r.dipindah).toEqual(['m1']);
		expect(r.tujuan.mahasiswa.map((m) => m.nim)).toEqual(['003', '001']);
		const [uts, kuis, tugas] = r.tujuan.komponen as [KomponenBiasa, KomponenBiasa, KomponenTugas];
		expect(uts.nilai.m1).toBe(80);
		expect(kuis.nilaiSub[kuis.sub[0].id].m1).toBe(60);
		expect(tugas.centang[tugas.tugas[0].id].m1).toBe(false);
		// K2 dan Proyek tidak ada di kelas tujuan
		expect(r.hilang.sort()).toEqual(['Kuis › K2', 'Proyek']);
		// Kelas tujuan asli tidak berubah
		expect(b.mahasiswa).toHaveLength(1);
	});

	it('menggabung ke NIM yang sudah ada tanpa menimpa nilai', () => {
		const { a, b } = siapkan();
		const r = rencanaPindahMahasiswa(a, b, ['m3', 'm2']);
		expect(r.baru).toBe(1);
		expect(r.digabung).toBe(1);
		expect(r.tujuan.mahasiswa).toHaveLength(2);
		const uts = r.tujuan.komponen[0] as KomponenBiasa;
		expect(uts.nilai.x1).toBe(50);
		expect(r.bentrok).toBe(1);
		expect(r.hilang).toEqual([]);
	});

	it('memberi id baru bila id mahasiswa sudah dipakai di kelas tujuan', () => {
		const { a, b } = siapkan();
		b.mahasiswa.push({ id: 'm1', nim: '999', nama: 'Lain' });
		const r = rencanaPindahMahasiswa(a, b, ['m1']);
		const baru = r.tujuan.mahasiswa.find((m) => m.nim === '001')!;
		expect(baru.id).not.toBe('m1');
		expect((r.tujuan.komponen[0] as KomponenBiasa).nilai[baru.id]).toBe(80);
	});
});
