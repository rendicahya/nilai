// Ekspor satu arah daftar folder dan kelas (tanpa mahasiswa dan nilai) untuk diimpor aplikasi lain, mis. Aegis.
// Format ini dibaca aplikasi lain: ubah field hanya dengan menaikkan `version`.
import type { Folder } from './types';

export interface EksporKelas {
	format: 'nilai-kelas';
	version: 1;
	exported: number;
	folders: { id: string; nama: string; induk: string | null }[];
	kelas: { id: string; nama: string; paralel: string | null; folder: string | null }[];
}

type KelasRingkas = { id: string; nama: string; paralel?: string | null; folder?: string | null };

export function buatEksporKelas(folders: Folder[], kelas: KelasRingkas[], waktu: number): EksporKelas {
	return {
		format: 'nilai-kelas',
		version: 1,
		exported: waktu,
		folders: folders.map((f) => ({ id: f.id, nama: f.nama, induk: f.induk ?? null })),
		kelas: kelas.map((k) => ({ id: k.id, nama: k.nama, paralel: k.paralel || null, folder: k.folder || null }))
	};
}

/** Nama file nilai-kelas-YYYY-MM-DD.json menurut tanggal lokal. */
export function namaFileEkspor(waktu: number): string {
	const d = new Date(waktu);
	const p = (n: number) => String(n).padStart(2, '0');
	return `nilai-kelas-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}
