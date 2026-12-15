import { describe, expect, it } from 'vitest';
import { bandingKelas, kelasBaru, namaKelas, paralelBerikutnya, salinStruktur } from './kelas';

describe('kelas paralel', () => {
	it('nama tampilan menambahkan huruf paralel', () => {
		expect(namaKelas({ nama: 'Pemrograman Web', paralel: 'B' })).toBe('Pemrograman Web B');
		expect(namaKelas({ nama: 'Pemrograman Web', paralel: null })).toBe('Pemrograman Web');
		expect(namaKelas({ nama: 'Pemrograman Web' })).toBe('Pemrograman Web');
	});

	it('huruf berikutnya adalah huruf pertama yang belum dipakai', () => {
		expect(paralelBerikutnya([])).toBe('A');
		expect(paralelBerikutnya(['A', 'B'])).toBe('C');
		expect(paralelBerikutnya(['A', 'C', null])).toBe('B');
		expect(paralelBerikutnya('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''))).toBeNull();
	});

	it('urut nama lalu huruf paralel', () => {
		const daftar = [
			{ nama: 'Basis Data', paralel: 'B' },
			{ nama: 'Algoritma', paralel: null },
			{ nama: 'Basis Data', paralel: 'A' },
			{ nama: 'Basis Data', paralel: null }
		].sort(bandingKelas);
		expect(daftar.map(namaKelas)).toEqual(['Algoritma', 'Basis Data', 'Basis Data A', 'Basis Data B']);
	});

	it('kelas baru dan salinan menyimpan huruf paralel', () => {
		const a = kelasBaru('Basis Data', 'A');
		expect(a.paralel).toBe('A');
		const b = salinStruktur(a, { nama: 'Basis Data', paralel: 'B', pertahankanMahasiswa: false, pertahankanKunci: true });
		expect(b.paralel).toBe('B');
		expect(b.id).not.toBe(a.id);
	});
});
