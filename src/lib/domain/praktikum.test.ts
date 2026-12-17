import { describe, expect, it } from 'vitest';
import { cekEmailAsisten, infoPraktikum, jsonStabil, pidKelas, pisahKomponen, rencanaSimpan } from './praktikum';
import { kelasBaru, komponenBiasa } from './kelas';

describe('praktikum', () => {
	it('pid dari uid dan id kelas', () => {
		expect(pidKelas('UID1', 'abc')).toBe('UID1_abc');
	});

	it('memeriksa email asisten', () => {
		expect(cekEmailAsisten('  ', [])).toMatch(/kosong/);
		expect(cekEmailAsisten('bukan-email', [])).toMatch(/tidak valid/);
		expect(cekEmailAsisten('Dosen@UB.ac.id', [], 'dosen@ub.ac.id')).toMatch(/sendiri/);
		expect(cekEmailAsisten('A@x.id', ['a@x.id'])).toMatch(/sudah terdaftar/);
		expect(cekEmailAsisten('a@x.id', [])).toBeNull();
	});

	it('JSON stabil tidak bergantung urutan kunci', () => {
		expect(jsonStabil({ b: 1, a: { d: [1, { y: 2, x: 1 }], c: 3 } })).toBe(jsonStabil({ a: { c: 3, d: [1, { x: 1, y: 2 }] }, b: 1 }));
		expect(jsonStabil({ a: 1 })).not.toBe(jsonStabil({ a: 2 }));
	});

	it('memisahkan komponen dosen dan praktikum', () => {
		const a = komponenBiasa('UTS');
		const b = { ...komponenBiasa('Modul 1'), praktikum: true };
		const { milik, praktikum } = pisahKomponen([a, b]);
		expect(milik.map((k) => k.nama)).toEqual(['UTS']);
		expect(praktikum.map((k) => k.nama)).toEqual(['Modul 1']);
	});

	it('hanya menulis komponen praktikum yang berubah, dan menghapus yang hilang', () => {
		const a = { ...komponenBiasa('Modul 1'), praktikum: true };
		const b = { ...komponenBiasa('Modul 2'), praktikum: true };
		const awal = rencanaSimpan([a, b], new Map());
		expect(awal.tulis.map((k) => k.nama)).toEqual(['Modul 1', 'Modul 2']);

		const a2 = { ...a, nilai: { m1: 80 } };
		const r = rencanaSimpan([a2], awal.tersimpan);
		expect(r.tulis.map((k) => k.nama)).toEqual(['Modul 1']);
		expect(r.hapus).toEqual([b.id]);

		expect(rencanaSimpan([a2], r.tersimpan).tulis).toEqual([]);
	});

	it('info yang disalin ke dokumen praktikum', () => {
		const k = kelasBaru('Basis Data', 'B');
		k.mahasiswa.push({ id: 'm1', nim: '1', nama: 'Ana' });
		k.komponen.push(komponenBiasa('UTS'));
		const i = infoPraktikum(k);
		expect(i).toEqual({ nama: 'Basis Data', paralel: 'B', mahasiswa: k.mahasiswa, terkunci: false });
		expect('komponen' in i).toBe(false);
	});
});
