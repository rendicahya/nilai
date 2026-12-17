// Memindah mahasiswa (beserta nilainya) dari satu kelas ke kelas lain, mis. karena salah input kelas.
import { idBaru } from './kelas';
import { normalisasiNIM } from './impor';
import type { Kelas, Komponen, KomponenBiasa, KomponenPG, KomponenTugas } from './types';

export interface RencanaPindah {
	/** Kelas tujuan setelah mahasiswa dan nilainya ditambahkan (salinan; aslinya tidak diubah). */
	tujuan: Kelas;
	/** Id mahasiswa di kelas asal yang dipindah (dihapus dari kelas asal). */
	dipindah: string[];
	/** Jumlah mahasiswa yang ditambahkan sebagai baris baru di kelas tujuan. */
	baru: number;
	/** Jumlah mahasiswa yang NIM-nya sudah ada di kelas tujuan; nilainya digabung ke baris itu. */
	digabung: number;
	/** Kolom nilai di kelas asal yang berisi nilai mahasiswa terpilih tetapi tidak punya pasangan di kelas tujuan. */
	hilang: string[];
	/** Jumlah nilai yang tidak disalin karena kelas tujuan sudah berisi nilai lain untuk mahasiswa itu. */
	bentrok: number;
}

const sama = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Pasangan komponen di kelas tujuan: nama dan jenis sama, dan sama-sama komponen praktikum atau bukan. */
function pasangan(daftar: Komponen[], k: Komponen): Komponen | undefined {
	return daftar.find((x) => x.jenis === k.jenis && !!x.praktikum === !!k.praktikum && sama(x.nama, k.nama));
}

/**
 * Menyusun pemindahan mahasiswa `ids` dari `asal` ke `tujuan`. Komponen dipasangkan menurut nama dan jenis,
 * subkomponen/tugas menurut nama. Mahasiswa yang NIM-nya sudah ada di tujuan digabung ke baris itu; nilai
 * yang sudah terisi di tujuan tidak ditimpa.
 */
export function rencanaPindahMahasiswa(asal: Kelas, tujuan: Kelas, ids: string[]): RencanaPindah {
	const t: Kelas = JSON.parse(JSON.stringify(tujuan));
	const nimTujuan = new Map<string, string>();
	for (const m of t.mahasiswa) {
		const n = normalisasiNIM(m.nim);
		if (n && !nimTujuan.has(n)) nimTujuan.set(n, m.id);
	}
	const idTujuan = new Set(t.mahasiswa.map((m) => m.id));

	/** id di kelas asal -> id di kelas tujuan */
	const peta = new Map<string, string>();
	let baru = 0;
	let digabung = 0;
	const pilih = new Set(ids);
	for (const m of asal.mahasiswa) {
		if (!pilih.has(m.id)) continue;
		const n = normalisasiNIM(m.nim);
		const ada = n ? nimTujuan.get(n) : undefined;
		if (ada) {
			peta.set(m.id, ada);
			digabung++;
			continue;
		}
		const id = idTujuan.has(m.id) ? idBaru() : m.id;
		idTujuan.add(id);
		t.mahasiswa.push({ id, nim: m.nim, nama: m.nama });
		if (n) nimTujuan.set(n, id);
		peta.set(m.id, id);
		baru++;
	}

	const hilang = new Set<string>();
	let bentrok = 0;
	const salin = <T>(src: Record<string, T> | undefined, dst: Record<string, T> | undefined, label: string) => {
		if (!src || ![...peta.keys()].some((id) => src[id] !== undefined)) return;
		if (!dst) {
			hilang.add(label);
			return;
		}
		for (const [lama, baruId] of peta) {
			const v = src[lama];
			if (v === undefined) continue;
			const w = dst[baruId];
			if (w === undefined) dst[baruId] = JSON.parse(JSON.stringify(v));
			else if (JSON.stringify(w) !== JSON.stringify(v)) bentrok++;
		}
	};

	for (const ka of asal.komponen) {
		const kt = pasangan(t.komponen, ka);
		if (ka.remedial) salin(ka.remedial.nilai, kt?.remedial?.nilai, `${ka.nama} › Remedial`);
		if (ka.jenis === 'biasa') {
			const b = kt as KomponenBiasa | undefined;
			if (!ka.sub.length) salin(ka.nilai, b && !b.sub.length ? b.nilai : undefined, ka.nama);
			for (const s of ka.sub) {
				const st = b?.sub.find((x) => sama(x.nama, s.nama));
				salin(ka.nilaiSub[s.id], b && st ? (b.nilaiSub[st.id] ??= {}) : undefined, `${ka.nama} › ${s.nama}`);
			}
		} else if (ka.jenis === 'tugas') {
			const tg = kt as KomponenTugas | undefined;
			for (const s of ka.tugas) {
				const st = tg?.tugas.find((x) => sama(x.nama, s.nama));
				salin(ka.centang[s.id], tg && st ? (tg.centang[st.id] ??= {}) : undefined, `${ka.nama} › ${s.nama}`);
			}
		} else {
			const pg = kt as KomponenPG | undefined;
			salin(ka.jawaban, pg && pg.jumlahSoal === ka.jumlahSoal ? pg.jawaban : undefined, ka.nama);
		}
	}

	return { tujuan: t, dipindah: [...peta.keys()], baru, digabung, hilang: [...hilang], bentrok };
}
