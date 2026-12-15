// Model data satu kelas. Satu kelas disimpan sebagai satu dokumen Firestore
// di users/{uid}/kelas/{kelasId}. Nilai kosong disimpan sebagai tidak ada (key dihapus),
// bukan undefined, karena Firestore menolak undefined.

export type Nilai = number | null;
export type PetaNilai = Record<string, number>; // mahasiswaId -> nilai

export interface Mahasiswa {
	id: string;
	nim: string;
	nama: string;
}

export interface Kolom {
	id: string;
	nama: string;
}

export type ModeRemedial = 'terbaik' | 'rata';

export interface Remedial {
	mode: ModeRemedial;
	nilai: PetaNilai;
}

interface KomponenDasar {
	id: string;
	nama: string;
	remedial?: Remedial | null;
}

/** Komponen nilai biasa: satu kolom Nilai, atau beberapa subkomponen yang dirata-rata. */
export interface KomponenBiasa extends KomponenDasar {
	jenis: 'biasa';
	nilai: PetaNilai;
	sub: Kolom[];
	nilaiSub: Record<string, PetaNilai>; // subId -> (mahasiswaId -> nilai)
}

/** Ujian pilihan ganda dengan beberapa kode soal. */
export interface KomponenPG extends KomponenDasar {
	jenis: 'pg';
	jumlahSoal: number;
	kode: string[];
	kunci: Record<string, string[]>; // kode -> jawaban per soal
	jawaban: Record<string, { kode: string; jawab: string[] }>; // mahasiswaId -> jawaban
}

/** Komponen tugas: kotak centang dikumpulkan/tidak per tugas, default tercentang. */
export interface KomponenTugas extends KomponenDasar {
	jenis: 'tugas';
	tugas: Kolom[];
	ya: number;
	tidak: number;
	// tugasId -> (mahasiswaId -> tercentang). Tidak ada entri berarti tercentang.
	centang: Record<string, Record<string, boolean>>;
}

export type Komponen = KomponenBiasa | KomponenPG | KomponenTugas;

export interface BatasNilai {
	min: number;
	max: number;
	huruf: string;
}

export interface PengaturanRekap {
	/** Urutan komponen yang pernah tampil di pilihan rekap (id). */
	urutan: string[];
	/** Komponen yang tidak dicentang (id). */
	dikecualikan: string[];
	bobot: Record<string, number>; // komponenId -> bobot (%)
	adjust: Record<string, number>; // komponenId atau "akhir" -> adjust
	batasNilai: BatasNilai[];
	batasLulus: string;
}

export interface Kelas {
	id: string;
	nama: string;
	/** Huruf kelas paralel (A, B, …); null/kosong berarti tidak ada. */
	paralel?: string | null;
	dibuat: number;
	diubah: number;
	mahasiswa: Mahasiswa[];
	komponen: Komponen[];
	rekap: PengaturanRekap;
	terkunci: boolean;
	/** Folder tempat kelas disimpan; null/kosong berarti di tingkat teratas. */
	folder?: string | null;
}

/** Folder untuk mengelompokkan kelas (prodi, tahun akademik, dll). Bisa bersarang. */
export interface Folder {
	id: string;
	nama: string;
	/** Folder induk; null berarti di tingkat teratas. */
	induk: string | null;
	dibuat: number;
}
