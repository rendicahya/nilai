// Operasi pada struktur kelas: membuat komponen, subkomponen, remedial, salin kelas, periksa data.
import { MAKS_SUB, PENGUMPULAN_DEFAULT, pengaturanRekapAwal, errorPG } from './nilai';
import { normalisasiNIM } from './impor';
import type { Kelas, Kolom, Komponen, KomponenBiasa, KomponenPG, KomponenTugas, ModeRemedial } from './types';

export function idBaru(): string {
	return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function kelasBaru(nama: string, paralel: string | null = null): Kelas {
	const now = Date.now();
	return { id: idBaru(), nama, paralel, dibuat: now, diubah: now, mahasiswa: [], komponen: [], rekap: pengaturanRekapAwal(), terkunci: false };
}

/** Huruf yang bisa dipilih sebagai kelas paralel. */
export const HURUF_PARALEL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** Nama yang ditampilkan: nama kelas diikuti huruf paralel bila ada, mis. "Pemrograman Web B". */
export function namaKelas(k: { nama: string; paralel?: string | null }): string {
	return k.paralel ? `${k.nama} ${k.paralel}` : k.nama;
}

/** Huruf paralel pertama yang belum dipakai; null bila semua sudah terpakai. */
export function paralelBerikutnya(dipakai: (string | null | undefined)[]): string | null {
	const set = new Set(dipakai);
	return HURUF_PARALEL.find((h) => !set.has(h)) ?? null;
}

/** Urutan kelas di pohon: nama, lalu huruf paralel (tanpa huruf lebih dulu). */
export function bandingKelas(a: { nama: string; paralel?: string | null }, b: { nama: string; paralel?: string | null }): number {
	return a.nama.localeCompare(b.nama, 'id', { numeric: true, sensitivity: 'base' }) || (a.paralel ?? '').localeCompare(b.paralel ?? '');
}

export function parseDaftar(teks: string): string[] {
	return String(teks || '').split(',').map((s) => s.trim()).filter(Boolean);
}

/** parseNamaTugas_: "5" berarti Tugas <mulai>..<mulai+4>, selain itu daftar nama dipisah koma. */
export function parseNamaTugas(teks: string, mulai: number): string[] | null {
	const s = String(teks || '').trim();
	if (/^\d+$/.test(s)) {
		const n = Number(s);
		if (n < 1 || n > MAKS_SUB) return null;
		return Array.from({ length: n }, (_, i) => `Tugas ${mulai + i}`);
	}
	return parseDaftar(s);
}

/** cekNamaSub_ */
export function cekNamaSub(nama: string[], sudahAda: string[]): string | null {
	if (!nama.length) return 'Nama subkomponen tidak boleh kosong.';
	if (sudahAda.length + nama.length > MAKS_SUB) return `Subkomponen terlalu banyak (maks ${MAKS_SUB}).`;
	const dipakai = new Set(['no.', 'nim', 'nama', 'nilai', ...sudahAda.map((n) => n.toLowerCase())]);
	for (const n of nama) {
		if (n.length > 100) return `Nama "${n.slice(0, 20)}…" terlalu panjang.`;
		const k = n.toLowerCase();
		if (dipakai.has(k)) return `Nama "${n}" sudah dipakai di komponen ini.`;
		dipakai.add(k);
	}
	return null;
}

const DICADANGKAN = ['mahasiswa', 'bobot', 'nilai', 'rekap', 'distribusi', 'impor', 'siakad'];

export function cekNamaKomponen(kelas: Kelas, nama: string, kecuali?: string): string | null {
	if (!nama) return 'Nama komponen tidak boleh kosong.';
	if (nama.length > 100) return 'Nama komponen terlalu panjang.';
	if (DICADANGKAN.includes(nama.toLowerCase())) return `Nama "${nama}" dicadangkan untuk sistem.`;
	if (kelas.komponen.some((k) => k.id !== kecuali && k.nama.toLowerCase() === nama.toLowerCase()))
		return `Komponen "${nama}" sudah ada.`;
	return null;
}

const kolom = (nama: string[]): Kolom[] => nama.map((n) => ({ id: idBaru(), nama: n }));

export function komponenBiasa(nama: string, sub: string[] = []): KomponenBiasa {
	const k: KomponenBiasa = { id: idBaru(), nama, jenis: 'biasa', nilai: {}, sub: kolom(sub), nilaiSub: {}, remedial: null };
	for (const s of k.sub) k.nilaiSub[s.id] = {};
	return k;
}

export function komponenTugas(nama: string, tugas: string[]): KomponenTugas {
	return { id: idBaru(), nama, jenis: 'tugas', tugas: kolom(tugas), ...PENGUMPULAN_DEFAULT, centang: {}, remedial: null };
}

export function komponenPG(nama: string, jumlahSoal: number, kode: string[]): KomponenPG {
	const kunci: Record<string, string[]> = {};
	for (const kd of kode) kunci[kd] = Array(jumlahSoal).fill('');
	return { id: idBaru(), nama, jenis: 'pg', jumlahSoal, kode, kunci, jawaban: {}, remedial: null };
}

/**
 * Menambah subkomponen. Bila komponen belum bersubkomponen dan kolom Nilai sudah berisi,
 * nilai lama dipindah ke subkomponen pertama bernama namaPindahan.
 */
export function tambahSub(k: KomponenBiasa, nama: string[], namaPindahan?: string) {
	if (k.sub.length === 0 && Object.keys(k.nilai).length > 0) {
		if (!namaPindahan) throw new Error('Nama subkomponen untuk nilai yang sudah ada belum diisi.');
		const pindah = { id: idBaru(), nama: namaPindahan };
		k.sub.push(pindah);
		k.nilaiSub[pindah.id] = k.nilai;
		k.nilai = {};
	}
	for (const s of kolom(nama)) {
		k.sub.push(s);
		k.nilaiSub[s.id] = {};
	}
}

export function hapusSub(k: KomponenBiasa, subId: string) {
	k.sub = k.sub.filter((s) => s.id !== subId);
	delete k.nilaiSub[subId];
}

export function pasangRemedial(k: Komponen, mode: ModeRemedial) {
	if (k.remedial) k.remedial.mode = mode;
	else k.remedial = { mode, nilai: {} };
}

/** Judul kolom nilai milik komponen: "Nilai Awal" bila ada remedial. */
export function judulNilai(k: Komponen) {
	return k.remedial ? 'Nilai Awal' : 'Nilai';
}

export function hapusKomponen(kelas: Kelas, id: string) {
	kelas.komponen = kelas.komponen.filter((k) => k.id !== id);
	kelas.rekap.urutan = kelas.rekap.urutan.filter((x) => x !== id);
	kelas.rekap.dikecualikan = kelas.rekap.dikecualikan.filter((x) => x !== id);
	delete kelas.rekap.bobot[id];
	delete kelas.rekap.adjust[id];
}

/**
 * Ganti nama. Menambah atau membuang awalan "#" mengembalikan centang rekap ke aturan default
 * (renameSheetUjian), yaitu komponen dikeluarkan dari daftar urutan.
 */
export function gantiNamaKomponen(kelas: Kelas, id: string, namaBaru: string) {
	const k = kelas.komponen.find((x) => x.id === id);
	if (!k) return;
	if (k.nama.startsWith('#') !== namaBaru.startsWith('#')) {
		kelas.rekap.urutan = kelas.rekap.urutan.filter((x) => x !== id);
		kelas.rekap.dikecualikan = kelas.rekap.dikecualikan.filter((x) => x !== id);
	}
	k.nama = namaBaru;
}

export function hapusMahasiswa(kelas: Kelas, ids: string[]) {
	const set = new Set(ids);
	kelas.mahasiswa = kelas.mahasiswa.filter((m) => !set.has(m.id));
	const buang = (p: Record<string, unknown>) => ids.forEach((id) => delete p[id]);
	for (const k of kelas.komponen) {
		if (k.remedial) buang(k.remedial.nilai);
		if (k.jenis === 'biasa') {
			buang(k.nilai);
			Object.values(k.nilaiSub).forEach(buang);
		} else if (k.jenis === 'tugas') Object.values(k.centang).forEach(buang);
		else buang(k.jawaban);
	}
}

/** NIM yang muncul lebih dari sekali (sudah dinormalisasi). */
export function nimGanda(kelas: Kelas): Set<string> {
	const hitung = new Map<string, number>();
	for (const m of kelas.mahasiswa) {
		const n = normalisasiNIM(m.nim);
		if (n) hitung.set(n, (hitung.get(n) ?? 0) + 1);
	}
	return new Set([...hitung].filter(([, c]) => c > 1).map(([n]) => n));
}

/** Baris "NIM<tab>Nama" atau "NIM;Nama" atau "NIM,Nama" dari tempelan. */
export function parseDaftarMahasiswa(teks: string): { nim: string; nama: string }[] {
	return teks
		.replace(/\r\n?/g, '\n')
		.split('\n')
		.map((b) => b.trim())
		.filter(Boolean)
		.map((b) => {
			const bagian = b.includes('\t') ? b.split('\t') : b.split(/[;,]/);
			const sel = bagian.map((s) => s.trim()).filter((s) => s !== '');
			// Lewati kolom nomor urut di depan bila ada tiga kolom atau lebih
			if (sel.length >= 3 && /^\d{1,3}\.?$/.test(sel[0])) sel.shift();
			return { nim: (sel[0] ?? '').replace(/^'/, ''), nama: sel.slice(1).join(' ') };
		})
		// Baris judul (No./NIM/Nama) tidak mengandung angka di kolom NIM
		.filter((r) => /\d/.test(r.nim));
}

export interface OpsiSalin {
	nama: string;
	paralel?: string | null;
	pertahankanMahasiswa: boolean;
	pertahankanKunci: boolean;
}

/** salinKeKelasBaru: struktur, bobot, batas nilai, urutan rekap ikut; isian nilai dikosongkan. */
export function salinStruktur(asal: Kelas, opsi: OpsiSalin): Kelas {
	const salin: Kelas = JSON.parse(JSON.stringify(asal));
	const now = Date.now();
	salin.id = idBaru();
	salin.nama = opsi.nama;
	salin.paralel = opsi.paralel ?? null;
	salin.dibuat = now;
	salin.diubah = now;
	salin.terkunci = false;
	if (!opsi.pertahankanMahasiswa) salin.mahasiswa = [];
	for (const k of salin.komponen) {
		if (k.remedial) k.remedial.nilai = {};
		if (k.jenis === 'biasa') {
			k.nilai = {};
			for (const s of k.sub) k.nilaiSub[s.id] = {};
		} else if (k.jenis === 'tugas') k.centang = {};
		else {
			k.jawaban = {};
			if (!opsi.pertahankanKunci) for (const kd of k.kode) k.kunci[kd] = Array(k.jumlahSoal).fill('');
		}
	}
	salin.rekap.adjust = {};
	return salin;
}

export interface TemuanPeriksa {
	bagian: string;
	pesan: string;
}

function ringkasBaris(rows: number[], maks = 15) {
	return rows.length <= maks ? rows.join(', ') : `${rows.slice(0, maks).join(', ')}, … (+${rows.length - maks})`;
}

/** periksaData: data kosong, ganda, atau tidak valid. Nomor = No. mahasiswa. */
export function periksaData(kelas: Kelas): TemuanPeriksa[] {
	const hasil: TemuanPeriksa[] = [];
	const mhs = kelas.mahasiswa;
	const no = (pred: (i: number) => boolean) => mhs.map((_, i) => i).filter(pred).map((i) => i + 1);

	const nimKosong = no((i) => !normalisasiNIM(mhs[i].nim));
	if (nimKosong.length) hasil.push({ bagian: 'Mahasiswa', pesan: `NIM kosong: No. ${ringkasBaris(nimKosong)}` });
	const ganda = nimGanda(kelas);
	for (const n of ganda) {
		hasil.push({ bagian: 'Mahasiswa', pesan: `NIM ${n} ganda: No. ${ringkasBaris(no((i) => normalisasiNIM(mhs[i].nim) === n))}` });
	}
	const namaKosong = no((i) => !mhs[i].nama.trim());
	if (namaKosong.length) hasil.push({ bagian: 'Mahasiswa', pesan: `Nama kosong: No. ${ringkasBaris(namaKosong)}` });

	const cekPeta = (bagian: string, peta: Record<string, number>, wajib: boolean) => {
		const luar = no((i) => {
			const v = peta[mhs[i].id];
			return v !== undefined && (!Number.isFinite(v) || v < 0 || v > 100);
		});
		if (luar.length) hasil.push({ bagian, pesan: `Nilai di luar 0–100: No. ${ringkasBaris(luar)}` });
		if (wajib) {
			const kosong = no((i) => peta[mhs[i].id] === undefined);
			if (kosong.length) hasil.push({ bagian, pesan: `Nilai belum diisi: No. ${ringkasBaris(kosong)}` });
		}
	};

	for (const k of kelas.komponen) {
		if (k.jenis === 'biasa') {
			if (k.sub.length) for (const s of k.sub) cekPeta(`${k.nama} › ${s.nama}`, k.nilaiSub[s.id] ?? {}, true);
			else cekPeta(k.nama, k.nilai, true);
		} else if (k.jenis === 'pg') {
			const tanpaKode = no((i) => {
				const j = k.jawaban[mhs[i].id];
				return !!j && !j.kode && j.jawab.some((x) => x.trim() !== '');
			});
			if (tanpaKode.length) hasil.push({ bagian: k.nama, pesan: `Jawaban tanpa kode soal: No. ${ringkasBaris(tanpaKode)}` });
			const tanpaJawab = no((i) => {
				const j = k.jawaban[mhs[i].id];
				return !!j && !!j.kode && j.jawab.every((x) => x.trim() === '');
			});
			if (tanpaJawab.length) hasil.push({ bagian: k.nama, pesan: `Kode soal tanpa jawaban: No. ${ringkasBaris(tanpaJawab)}` });
			const salahKode = no((i) => errorPG(k, mhs[i].id) !== null);
			if (salahKode.length) hasil.push({ bagian: k.nama, pesan: `Kode soal tidak dikenal: No. ${ringkasBaris(salahKode)}` });
			for (const kd of k.kode) {
				const kosong = (k.kunci[kd] ?? []).map((x, i) => (x.trim() ? 0 : i + 1)).filter(Boolean);
				if (kosong.length) hasil.push({ bagian: `${k.nama}: Kunci`, pesan: `Kunci kode ${kd} kosong: soal ${ringkasBaris(kosong)}` });
			}
		}
		if (k.remedial) cekPeta(`${k.nama} › Remedial`, k.remedial.nilai, false);
	}
	return hasil;
}

/** Nilai kosong sebelum rekap (cekNilaiKosong). Tugas dan PG tidak dicek. */
export function nilaiKosong(kelas: Kelas, komponen: Komponen[]) {
	const hasil: { label: string; no: number[] }[] = [];
	for (const k of komponen) {
		if (k.jenis !== 'biasa') continue;
		const kolomCek = k.sub.length ? k.sub.map((s) => ({ label: `${k.nama} › ${s.nama}`, peta: k.nilaiSub[s.id] ?? {} })) : [{ label: k.nama, peta: k.nilai }];
		for (const c of kolomCek) {
			const no = kelas.mahasiswa.map((m, i) => (c.peta[m.id] === undefined ? i + 1 : 0)).filter(Boolean);
			if (no.length) hasil.push({ label: c.label, no });
		}
	}
	return hasil;
}
