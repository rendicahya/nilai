// Perhitungan nilai, disalin dari rumus di Code.gs (nilai-spreadsheet).
// Setiap fungsi menyebut rumus sheet asalnya.
import type {
	BatasNilai,
	Kelas,
	Komponen,
	KomponenBiasa,
	KomponenPG,
	KomponenTugas,
	Mahasiswa,
	Nilai,
	PengaturanRekap
} from './types';

// CONFIG.GRADE_DATA: [min, max, huruf], urut naik
export const GRADE_DATA: BatasNilai[] = [
	{ min: 0, max: 44, huruf: 'E' },
	{ min: 44, max: 50, huruf: 'D' },
	{ min: 50, max: 55, huruf: 'D+' },
	{ min: 55, max: 60, huruf: 'C' },
	{ min: 60, max: 69, huruf: 'C+' },
	{ min: 69, max: 75, huruf: 'B' },
	{ min: 75, max: 80, huruf: 'B+' },
	{ min: 80, max: 100, huruf: 'A' }
];
export const BATAS_LULUS_DEFAULT = 'D';
export const PENGUMPULAN_DEFAULT = { ya: 100, tidak: 0 };
export const MAKS_SUB = 50;
export const PEMISAH_SUB = ' › ';

export const MODE_REMEDIAL = {
	terbaik: 'nilai terbaik',
	rata: 'rata-rata nilai awal dan remedial'
} as const;

export function pengaturanRekapAwal(): PengaturanRekap {
	return {
		urutan: [],
		dikecualikan: [],
		bobot: {},
		adjust: {},
		batasNilai: GRADE_DATA.map((b) => ({ ...b })),
		batasLulus: BATAS_LULUS_DEFAULT
	};
}

/** N() di Sheets: kosong dihitung 0. */
const N = (v: Nilai) => (v === null || Number.isNaN(v) ? 0 : v);
const ada = (v: number | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

// ---------- Nilai per komponen ----------

/**
 * rumusRataSub_: =IF(COUNT(sub)=0,"",SUM(sub)/COLUMNS(sub)).
 * Tanpa subkomponen, kolom Nilai diisi langsung.
 */
export function nilaiBiasa(k: KomponenBiasa, mhsId: string): Nilai {
	if (k.sub.length === 0) {
		const v = k.nilai[mhsId];
		return ada(v) ? v : null;
	}
	let jumlah = 0;
	let terisi = 0;
	for (const s of k.sub) {
		const v = k.nilaiSub[s.id]?.[mhsId];
		if (ada(v)) {
			jumlah += v;
			terisi++;
		}
	}
	return terisi === 0 ? null : jumlah / k.sub.length;
}

export function tercentang(k: KomponenTugas, tugasId: string, mhsId: string): boolean {
	return k.centang[tugasId]?.[mhsId] ?? true;
}

/** rumusPengumpulan_: =tidak+(ya-tidak)*SUMPRODUCT(centang*1)/COLUMNS(centang). */
export function nilaiTugas(k: KomponenTugas, mhsId: string): Nilai {
	const n = k.tugas.length;
	if (n === 0) return null; // COLUMNS dari rentang kosong: tidak terdefinisi di sheet
	const dicentang = k.tugas.filter((t) => tercentang(k, t.id, mhsId)).length;
	return k.tidak + ((k.ya - k.tidak) * dicentang) / n;
}

/**
 * buatJawabanSheet: =IF(kode="","",SUMPRODUCT(--(jawaban=barisKunci))*(100/jumlahSoal)).
 * Perbandingan teks di Sheets tidak membedakan huruf besar/kecil, dan sel kosong sama dengan
 * sel kosong. Kode soal yang tidak ada di kunci menghasilkan #N/A di sheet; di sini null
 * dan errorPG() melaporkannya.
 */
export function nilaiPG(k: KomponenPG, mhsId: string): Nilai {
	const j = k.jawaban[mhsId];
	if (!j || !j.kode) return null;
	const kunci = k.kunci[j.kode];
	if (!kunci || !k.kode.includes(j.kode)) return null;
	let benar = 0;
	for (let i = 0; i < k.jumlahSoal; i++) {
		const a = (j.jawab[i] ?? '').trim().toUpperCase();
		const b = (kunci[i] ?? '').trim().toUpperCase();
		if (a === b) benar++;
	}
	return benar * (100 / k.jumlahSoal);
}

export function errorPG(k: KomponenPG, mhsId: string): string | null {
	const j = k.jawaban[mhsId];
	if (!j || !j.kode) return null;
	return k.kode.includes(j.kode) ? null : `Kode soal "${j.kode}" tidak ada`;
}

/** Nilai milik komponen itu sendiri (kolom Nilai / Nilai Awal). */
export function nilaiAwal(k: Komponen, mhsId: string): Nilai {
	switch (k.jenis) {
		case 'biasa':
			return nilaiBiasa(k, mhsId);
		case 'tugas':
			return nilaiTugas(k, mhsId);
		case 'pg':
			return nilaiPG(k, mhsId);
	}
}

/**
 * rumusRemedial_: =IF(r="",IF(a="","",a), terbaik ? MAX(N(a),r) : (N(a)+r)/2).
 * Tanpa kolom remedial, nilai akhir komponen = nilai awal.
 */
export function nilaiKomponen(k: Komponen, mhsId: string): Nilai {
	const a = nilaiAwal(k, mhsId);
	if (!k.remedial) return a;
	const r = k.remedial.nilai[mhsId];
	if (!ada(r)) return a;
	return k.remedial.mode === 'terbaik' ? Math.max(N(a), r) : (N(a) + r) / 2;
}

// ---------- Rekap ----------

export function diabaikanDefault(nama: string) {
	return nama.startsWith('#');
}

/** ikutRekap: komponen yang pernah tampil di pilihan mengikuti centang; yang baru ikut kecuali berawalan "#". */
export function ikutRekap(k: Komponen, r: PengaturanRekap) {
	if (r.urutan.includes(k.id)) return !r.dikecualikan.includes(k.id);
	return !diabaikanDefault(k.nama);
}

/** urutkanSesuai: urut menurut r.urutan; yang belum ada ditaruh di akhir dengan urutan asli. */
export function urutkanSesuai<T extends { id: string }>(daftar: T[], urutan: string[]): T[] {
	const pos = (id: string) => {
		const i = urutan.indexOf(id);
		return i === -1 ? Number.MAX_SAFE_INTEGER : i;
	};
	return daftar
		.map((x, i) => ({ x, i }))
		.sort((a, b) => pos(a.x.id) - pos(b.x.id) || a.i - b.i)
		.map((o) => o.x);
}

export function kandidatRekap(kelas: Kelas) {
	return urutkanSesuai(kelas.komponen, kelas.rekap.urutan).map((k) => ({
		komponen: k,
		dicentang: ikutRekap(k, kelas.rekap)
	}));
}

export function komponenRekap(kelas: Kelas): Komponen[] {
	return urutkanSesuai(
		kelas.komponen.filter((k) => ikutRekap(k, kelas.rekap)),
		kelas.rekap.urutan
	);
}

const batas = (v: number) => Math.min(100, Math.max(0, v));

/** =MIN(100,MAX(0,N(nilai komponen)+adjust)) */
export function nilaiRekapKomponen(k: Komponen, mhsId: string, adjust: number): number {
	return batas(N(nilaiKomponen(k, mhsId)) + adjust);
}

/** =MIN(100,MAX(0,SUMPRODUCT(nilai,bobot)/100 + adjustAkhir)) */
export function nilaiAkhir(nilai: number[], bobot: number[], adjustAkhir: number): number {
	let s = 0;
	for (let i = 0; i < nilai.length; i++) s += nilai[i] * (bobot[i] ?? 0);
	return batas(s / 100 + adjustAkhir);
}

/**
 * =INDEX(Nilai!C:C,MATCH(akhir,Nilai!A:A,1)): huruf dari batas Min terbesar yang <= nilai.
 * Mengembalikan "" bila nilai di bawah semua batas (#N/A di sheet).
 */
export function nilaiHuruf(v: number, batasNilai: BatasNilai[]): string {
	const urut = [...batasNilai].sort((a, b) => a.min - b.min);
	let huruf = '';
	for (const b of urut) if (b.min <= v) huruf = b.huruf;
	return huruf;
}

export function totalBobot(r: PengaturanRekap, komponen: Komponen[]) {
	return komponen.reduce((s, k) => s + (r.bobot[k.id] ?? 0), 0);
}

/** perbaruiRekap menolak bila Math.round(total*100)/100 !== 100 */
export function bobotLengkap(total: number) {
	return Math.round(total * 100) / 100 === 100;
}

export interface BarisRekap {
	mahasiswa: Mahasiswa;
	nilai: number[];
	akhir: number;
	huruf: string;
}

export interface Statistik {
	min: number | null;
	rata: number | null;
	median: number | null;
	max: number | null;
	stdev: number | null;
}

export function statistik(v: number[]): Statistik {
	if (v.length === 0) return { min: null, rata: null, median: null, max: null, stdev: null };
	const urut = [...v].sort((a, b) => a - b);
	const n = v.length;
	const rata = v.reduce((s, x) => s + x, 0) / n;
	const median = n % 2 ? urut[(n - 1) / 2] : (urut[n / 2 - 1] + urut[n / 2]) / 2;
	// STDEV: simpangan baku sampel; #DIV/0! bila n < 2
	const stdev = n < 2 ? null : Math.sqrt(v.reduce((s, x) => s + (x - rata) ** 2, 0) / (n - 1));
	return { min: urut[0], rata, median, max: urut[n - 1], stdev };
}

export function hitungRekap(kelas: Kelas) {
	const komponen = komponenRekap(kelas);
	const r = kelas.rekap;
	const bobot = komponen.map((k) => r.bobot[k.id] ?? 0);
	const adjAkhir = r.adjust['akhir'] ?? 0;
	const baris: BarisRekap[] = kelas.mahasiswa.map((m) => {
		const nilai = komponen.map((k) => nilaiRekapKomponen(k, m.id, r.adjust[k.id] ?? 0));
		const akhir = nilaiAkhir(nilai, bobot, adjAkhir);
		return { mahasiswa: m, nilai, akhir, huruf: nilaiHuruf(akhir, r.batasNilai) };
	});
	const statKomponen = komponen.map((_, i) => statistik(baris.map((b) => b.nilai[i])));
	const statAkhir = statistik(baris.map((b) => b.akhir));
	const total = totalBobot(r, komponen);
	return { komponen, bobot, baris, statKomponen, statAkhir, total, lengkap: bobotLengkap(total) };
}

export type HasilRekap = ReturnType<typeof hitungRekap>;

// ---------- Distribusi ----------

/** Huruf urut dari tertinggi (A dulu), seperti sheet Distribusi. */
export function hurufTurun(batasNilai: BatasNilai[]) {
	return [...batasNilai].sort((a, b) => b.min - a.min).map((b) => b.huruf);
}

/** INDEX(Nilai!A:A, MATCH(batasLulus, Nilai!C:C, 0)) */
export function minLulus(r: PengaturanRekap): number | null {
	const b = r.batasNilai.find((x) => x.huruf === r.batasLulus);
	return b ? b.min : null;
}

/** Jumlah per huruf memakai batas Min: COUNTIF(>=min_k) - COUNTIF(>=min huruf di atasnya). */
export function hitungHuruf(v: number[], batasNilai: BatasNilai[]): Record<string, number> {
	const turun = [...batasNilai].sort((a, b) => b.min - a.min);
	const hasil: Record<string, number> = {};
	turun.forEach((b, k) => {
		const atas = v.filter((x) => x >= b.min).length;
		const lebih = k === 0 ? 0 : v.filter((x) => x >= turun[k - 1].min).length;
		hasil[b.huruf] = atas - lebih;
	});
	return hasil;
}

export function hitungDistribusi(kelas: Kelas, rekap: HasilRekap) {
	const r = kelas.rekap;
	const jumlahMhs = kelas.mahasiswa.length;
	const akhir = rekap.baris.map((b) => b.akhir);
	const huruf = hurufTurun(r.batasNilai);

	// 1. COUNTIF(huruf) per nilai huruf, persentase = jumlah / jumlah mahasiswa
	const perHuruf = huruf.map((h) => {
		const jumlah = rekap.baris.filter((b) => b.huruf === h).length;
		return { huruf: h, jumlah, persen: jumlahMhs ? jumlah / jumlahMhs : 0 };
	});

	// 2. Ringkasan nilai akhir
	const min = minLulus(r);
	const lulus = min === null ? 0 : akhir.filter((v) => v >= min).length;
	const stat = statistik(akhir);
	const ringkasan = {
		jumlah: akhir.length,
		...stat,
		lulus,
		tidakLulus: akhir.length - lulus,
		persenLulus: akhir.length === 0 ? 0 : lulus / akhir.length
	};

	// 3. Sebaran per rentang 10
	const sebaran = Array.from({ length: 10 }, (_, i) => {
		const lo = i * 10;
		const jumlah = akhir.filter((v) => v >= lo && (i < 9 ? v < lo + 10 : v <= 100)).length;
		return { label: i < 9 ? `${lo}–<${lo + 10}` : `${lo}–100`, jumlah };
	});

	// 4. Statistik per komponen + nilai akhir
	const perKomponen = [
		...rekap.komponen.map((k, i) => ({ label: k.nama, v: rekap.baris.map((b) => b.nilai[i]) })),
		{ label: 'Nilai Akhir', v: akhir }
	].map(({ label, v }) => ({
		label,
		...statistik(v),
		persenLulus: v.length === 0 || min === null ? 0 : v.filter((x) => x >= min).length / v.length,
		huruf: hitungHuruf(v, r.batasNilai)
	}));

	return { huruf, perHuruf, ringkasan, sebaran, perKomponen };
}

// ---------- Format ----------

const fmt = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
export function formatNilai(v: number | null | undefined): string {
	return v === null || v === undefined || Number.isNaN(v) ? '' : fmt.format(v);
}
const fmtPersen = new Intl.NumberFormat('id-ID', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function formatPersen(v: number): string {
	return fmtPersen.format(v);
}
