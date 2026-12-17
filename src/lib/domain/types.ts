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
	/** Komponen praktikum: disimpan terpisah (praktikum/{pid}/komponen) dan bisa diisi asisten. */
	praktikum?: boolean;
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

/**
 * Praktikum sebuah kelas, di praktikum/{uidDosen}_{kelasId}. Asisten (berdasarkan email Google) hanya bisa
 * membaca dokumen ini dan komponen di bawahnya; dokumen kelas milik dosen tetap tertutup bagi mereka.
 * Daftar mahasiswa disalin dari kelas setiap kali dosen menyimpan.
 */
export interface Praktikum {
	pemilik: string;
	kelasId: string;
	nama: string;
	paralel: string | null;
	namaDosen: string;
	asisten: string[];
	mahasiswa: Mahasiswa[];
	terkunci: boolean;
	diubah: number;
}

/** Satu komponen praktikum, di praktikum/{pid}/komponen/{komponenId}. */
export interface DokKomponenPraktikum {
	komponen: Komponen;
	dibuat: number;
	diubah: number;
	oleh: string;
}

/** Penanda untuk asisten, di asisten/{email}/kelas/{pid}, supaya asisten bisa menemukan kelasnya. */
export interface UndanganAsisten {
	pid: string;
	nama: string;
	paralel: string | null;
	namaDosen: string;
	terkunci: boolean;
	diubah: number;
}

/** Folder untuk mengelompokkan kelas (prodi, tahun akademik, dll). Bisa bersarang. */
export interface Folder {
	id: string;
	nama: string;
	/** Folder induk; null berarti di tingkat teratas. */
	induk: string | null;
	dibuat: number;
}
