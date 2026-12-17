// Fungsi murni untuk praktikum: id dokumen, email asisten, dan pembanding perubahan komponen.
import type { Kelas, Komponen, Praktikum } from './types';

/** Id dokumen praktikum: uid dosen dan id kelas (keduanya tanpa "_"). */
export function pidKelas(uid: string, kelasId: string): string {
	return `${uid}_${kelasId}`;
}

export function normalisasiEmail(email: string): string {
	return email.trim().toLowerCase();
}

export function cekEmailAsisten(email: string, sudahAda: string[], emailSendiri?: string | null): string | null {
	const e = normalisasiEmail(email);
	if (!e) return 'Email tidak boleh kosong.';
	if (!/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(e)) return 'Format email tidak valid.';
	if (emailSendiri && e === normalisasiEmail(emailSendiri)) return 'Itu email Anda sendiri.';
	if (sudahAda.includes(e)) return 'Email ini sudah terdaftar sebagai asisten.';
	if (sudahAda.length >= 30) return 'Asisten terlalu banyak (maks 30).';
	return null;
}

/** JSON dengan kunci terurut, supaya urutan kunci dari Firestore tidak dianggap perubahan. */
export function jsonStabil(v: unknown): string {
	return JSON.stringify(v, (_k, x) =>
		x && typeof x === 'object' && !Array.isArray(x)
			? Object.fromEntries(Object.keys(x).sort().map((k) => [k, (x as Record<string, unknown>)[k]]))
			: x
	);
}

/** Bagian kelas yang disalin ke dokumen praktikum. */
export function infoPraktikum(k: Kelas): Pick<Praktikum, 'nama' | 'paralel' | 'mahasiswa' | 'terkunci'> {
	return { nama: k.nama, paralel: k.paralel ?? null, mahasiswa: k.mahasiswa, terkunci: k.terkunci };
}

export function pisahKomponen(daftar: Komponen[]): { milik: Komponen[]; praktikum: Komponen[] } {
	return { milik: daftar.filter((k) => !k.praktikum), praktikum: daftar.filter((k) => k.praktikum) };
}

export interface RencanaSimpan {
	tulis: Komponen[];
	hapus: string[];
	tersimpan: Map<string, string>;
}

/** Komponen praktikum yang perlu ditulis/dihapus dibanding versi tersimpan terakhir. */
export function rencanaSimpan(komponen: Komponen[], tersimpan: Map<string, string>): RencanaSimpan {
	const baru = new Map<string, string>();
	const tulis: Komponen[] = [];
	for (const k of komponen) {
		const j = jsonStabil(k);
		baru.set(k.id, j);
		if (tersimpan.get(k.id) !== j) tulis.push(k);
	}
	const hapus = [...tersimpan.keys()].filter((id) => !baru.has(id));
	return { tulis, hapus, tersimpan: baru };
}
