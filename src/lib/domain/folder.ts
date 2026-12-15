// Folder bersarang untuk mengelompokkan kelas.
import type { Folder } from './types';

const urutNama = new Intl.Collator('id', { numeric: true, sensitivity: 'base' });

export function bandingNama(a: string, b: string): number {
	return urutNama.compare(a, b);
}

export function petaFolder(folders: Folder[]): Map<string, Folder> {
	return new Map(folders.map((f) => [f.id, f]));
}

/** Folder yang benar-benar ada; id yang tidak dikenal (folder sudah dihapus) dianggap tingkat teratas. */
export function folderSah(folders: Folder[], id: string | null | undefined): string | null {
	return id && folders.some((f) => f.id === id) ? id : null;
}

/** Jalur dari tingkat teratas sampai folder id (termasuk folder itu sendiri). */
export function jalurFolder(folders: Folder[], id: string | null | undefined): Folder[] {
	const peta = petaFolder(folders);
	const jalur: Folder[] = [];
	const dilihat = new Set<string>();
	let f = id ? peta.get(id) : undefined;
	while (f && !dilihat.has(f.id)) {
		dilihat.add(f.id);
		jalur.unshift(f);
		f = f.induk ? peta.get(f.induk) : undefined;
	}
	return jalur;
}

export function labelJalur(folders: Folder[], id: string | null | undefined): string {
	return jalurFolder(folders, id).map((f) => f.nama).join(' / ');
}

/** Folder id beserta seluruh subfoldernya. */
export function keturunan(folders: Folder[], id: string): Set<string> {
	const hasil = new Set([id]);
	let bertambah = true;
	while (bertambah) {
		bertambah = false;
		for (const f of folders) {
			if (f.induk && hasil.has(f.induk) && !hasil.has(f.id)) {
				hasil.add(f.id);
				bertambah = true;
			}
		}
	}
	return hasil;
}

/** Folder tidak boleh dipindah ke dirinya sendiri atau ke salah satu subfoldernya. */
export function bolehPindahFolder(folders: Folder[], id: string, tujuan: string | null): boolean {
	return tujuan === null || !keturunan(folders, id).has(tujuan);
}

export function subfolder(folders: Folder[], induk: string | null): Folder[] {
	return folders.filter((f) => folderSah(folders, f.induk) === induk).sort((a, b) => bandingNama(a.nama, b.nama));
}

export interface PilihanFolder {
	folder: Folder;
	tingkat: number;
}

/** Semua folder sebagai pohon yang diratakan (untuk daftar pilihan "Pindahkan ke"). */
export function pohonFolder(folders: Folder[]): PilihanFolder[] {
	const hasil: PilihanFolder[] = [];
	const dilihat = new Set<string>();
	const jalan = (induk: string | null, tingkat: number) => {
		for (const f of subfolder(folders, induk)) {
			if (dilihat.has(f.id)) continue;
			dilihat.add(f.id);
			hasil.push({ folder: f, tingkat });
			jalan(f.id, tingkat + 1);
		}
	};
	jalan(null, 0);
	return hasil;
}

/** Pesan galat bila nama folder tidak boleh dipakai, null bila boleh. */
export function cekNamaFolder(folders: Folder[], nama: string, induk: string | null, kecuali?: string): string | null {
	const n = nama.trim();
	if (!n) return 'Nama folder tidak boleh kosong.';
	if (n.length > 200) return 'Nama folder terlalu panjang.';
	if (n.includes('/')) return 'Nama folder tidak boleh mengandung "/".';
	const ganda = subfolder(folders, induk).some((f) => f.id !== kecuali && bandingNama(f.nama, n) === 0);
	if (ganda) return `Sudah ada folder "${n}" di tempat ini.`;
	return null;
}
