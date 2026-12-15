import { describe, expect, it } from 'vitest';
import { bolehPindahFolder, cekNamaFolder, folderSah, jalurFolder, keturunan, labelJalur, pohonFolder, ratakanPohon, subfolder } from './folder';
import type { BarisPohon } from './folder';
import type { Folder } from './types';

const f = (id: string, nama: string, induk: string | null): Folder => ({ id, nama, induk, dibuat: 0 });

// TI / 2026 Ganjil, TI / 2025 Genap, SI / 2026 Ganjil
const folders = [
	f('ti', 'Teknik Informatika', null),
	f('si', 'Sistem Informasi', null),
	f('ti26', '2026 Ganjil', 'ti'),
	f('ti25', '2025 Genap', 'ti'),
	f('si26', '2026 Ganjil', 'si'),
	f('a', 'Kelas A', 'ti26')
];

describe('folder', () => {
	it('jalur dan label', () => {
		expect(jalurFolder(folders, 'a').map((x) => x.id)).toEqual(['ti', 'ti26', 'a']);
		expect(labelJalur(folders, 'ti26')).toBe('Teknik Informatika / 2026 Ganjil');
		expect(jalurFolder(folders, null)).toEqual([]);
		expect(jalurFolder(folders, 'hilang')).toEqual([]);
	});

	it('jalur tidak berputar selamanya bila data induk melingkar', () => {
		const lingkar = [f('x', 'X', 'y'), f('y', 'Y', 'x')];
		expect(jalurFolder(lingkar, 'x').length).toBe(2);
	});

	it('folder tak dikenal dianggap tingkat teratas', () => {
		expect(folderSah(folders, 'hilang')).toBeNull();
		expect(folderSah(folders, undefined)).toBeNull();
		expect(folderSah(folders, 'ti')).toBe('ti');
		expect(subfolder([...folders, f('yatim', 'Yatim', 'hilang')], null).map((x) => x.id)).toEqual(['si', 'ti', 'yatim']);
	});

	it('keturunan dan larangan pindah ke dalam diri sendiri', () => {
		expect([...keturunan(folders, 'ti')].sort()).toEqual(['a', 'ti', 'ti25', 'ti26']);
		expect(bolehPindahFolder(folders, 'ti', 'a')).toBe(false);
		expect(bolehPindahFolder(folders, 'ti', 'ti')).toBe(false);
		expect(bolehPindahFolder(folders, 'ti26', 'si')).toBe(true);
		expect(bolehPindahFolder(folders, 'ti26', null)).toBe(true);
	});

	it('pohon urut nama (angka alami) dengan tingkat', () => {
		expect(pohonFolder(folders).map((p) => `${p.tingkat}:${p.folder.id}`)).toEqual([
			'0:si',
			'1:si26',
			'0:ti',
			'1:ti25',
			'1:ti26',
			'2:a'
		]);
	});

	it('pohon folder dan kelas yang diratakan', () => {
		const kelas = [
			{ id: 'k1', folder: 'a' },
			{ id: 'k2', folder: 'ti' },
			{ id: 'k3', folder: null },
			{ id: 'k4', folder: 'hilang' }
		];
		const label = (b: BarisPohon<(typeof kelas)[number]>) =>
			`${b.tingkat}:${b.jenis === 'folder' ? b.folder.id + (b.punyaIsi ? '+' : '') : b.kelas.id}`;
		expect(ratakanPohon(folders, kelas, null, new Set()).map(label)).toEqual([
			'0:si+',
			'1:si26',
			'0:ti+',
			'1:ti25',
			'1:ti26+',
			'2:a+',
			'3:k1',
			'1:k2',
			'0:k3',
			'0:k4'
		]);
		// Folder tertutup: isinya disembunyikan; akar = folder yang sedang dibuka
		expect(ratakanPohon(folders, kelas, 'ti', new Set(['ti26'])).map(label)).toEqual(['0:ti25', '0:ti26+', '0:k2']);
	});

	it('nama folder', () => {
		expect(cekNamaFolder(folders, '  ', null)).toMatch(/kosong/);
		expect(cekNamaFolder(folders, 'a/b', null)).toMatch(/"\/"/);
		expect(cekNamaFolder(folders, 'teknik informatika', null)).toMatch(/Sudah ada/);
		// Nama sama boleh di induk berbeda, dan boleh dipakai folder itu sendiri saat ganti nama
		expect(cekNamaFolder(folders, '2026 Ganjil', 'ti25')).toBeNull();
		expect(cekNamaFolder(folders, '2026 Ganjil', 'ti', 'ti26')).toBeNull();
		expect(cekNamaFolder(folders, '2026 Ganjil', 'ti')).toMatch(/Sudah ada/);
	});
});
