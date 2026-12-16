import { describe, expect, it } from 'vitest';
import { buatEksporKelas, namaFileEkspor } from './eksporKelas';

describe('buatEksporKelas', () => {
	it('hanya memuat field folder dan kelas yang disepakati', () => {
		const hasil = buatEksporKelas(
			[{ id: 'f1', nama: 'TI', induk: null, dibuat: 1 }],
			[
				{ id: 'k1', nama: 'Pemrograman Web', paralel: 'A', folder: 'f1', jumlahMahasiswa: 40 } as never,
				{ id: 'k2', nama: 'Basis Data', paralel: '', folder: undefined }
			],
			123
		);
		expect(hasil).toEqual({
			format: 'nilai-kelas',
			version: 1,
			exported: 123,
			folders: [{ id: 'f1', nama: 'TI', induk: null }],
			kelas: [
				{ id: 'k1', nama: 'Pemrograman Web', paralel: 'A', folder: 'f1' },
				{ id: 'k2', nama: 'Basis Data', paralel: null, folder: null }
			]
		});
	});

	it('nama file memakai tanggal lokal', () => {
		expect(namaFileEkspor(new Date(2026, 11, 5, 23, 59).getTime())).toBe('nilai-kelas-2026-12-05.json');
	});
});
