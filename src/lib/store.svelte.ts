// State aplikasi: login, daftar kelas, kelas yang sedang dibuka, dan penyimpanan ke Firestore.
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import type { Kelas } from './domain/types';
import { pengaturanRekapAwal } from './domain/nilai';

export interface RingkasKelas {
	id: string;
	nama: string;
	jumlahMahasiswa: number;
	jumlahKomponen: number;
	diubah: number;
	terkunci: boolean;
}

type StatusSimpan = 'tersimpan' | 'menyimpan' | 'belum' | 'gagal';

class Aplikasi {
	user = $state<User | null>(null);
	authSiap = $state(false);
	daftar = $state<RingkasKelas[]>([]);
	memuatDaftar = $state(false);
	kelas = $state<Kelas | null>(null);
	memuatKelas = $state(false);
	statusSimpan = $state<StatusSimpan>('tersimpan');
	galat = $state<string | null>(null);

	private timer: ReturnType<typeof setTimeout> | null = null;

	mulai() {
		if (!auth) {
			this.authSiap = true;
			return;
		}
		onAuthStateChanged(auth, (u) => {
			this.user = u;
			this.authSiap = true;
			this.kelas = null;
			if (u) void this.muatDaftar();
			else this.daftar = [];
		});
		window.addEventListener('beforeunload', (e) => {
			if (this.statusSimpan === 'belum' || this.statusSimpan === 'menyimpan') {
				void this.simpanSekarang();
				e.preventDefault();
			}
		});
	}

	async masuk() {
		if (!auth) return;
		const provider = new GoogleAuthProvider();
		provider.setCustomParameters({ prompt: 'select_account' });
		await signInWithPopup(auth, provider);
	}

	async keluar() {
		await this.simpanSekarang();
		if (auth) await signOut(auth);
	}

	private koleksi() {
		if (!db || !this.user) throw new Error('Belum masuk.');
		return collection(db, 'users', this.user.uid, 'kelas');
	}

	async muatDaftar() {
		this.memuatDaftar = true;
		try {
			const snap = await getDocs(this.koleksi());
			this.daftar = snap.docs
				.map((d) => {
					const k = d.data() as Kelas;
					return {
						id: d.id,
						nama: k.nama,
						jumlahMahasiswa: k.mahasiswa?.length ?? 0,
						jumlahKomponen: k.komponen?.length ?? 0,
						diubah: k.diubah ?? 0,
						terkunci: !!k.terkunci
					};
				})
				.sort((a, b) => b.diubah - a.diubah);
		} catch (e) {
			this.galat = pesanGalat(e);
		} finally {
			this.memuatDaftar = false;
		}
	}

	async buka(id: string) {
		if (this.kelas?.id === id) return;
		await this.simpanSekarang();
		this.memuatKelas = true;
		this.kelas = null;
		try {
			const snap = await getDoc(doc(this.koleksi(), id));
			if (!snap.exists()) throw new Error('Kelas tidak ditemukan.');
			const k = snap.data() as Kelas;
			k.rekap = { ...pengaturanRekapAwal(), ...(k.rekap ?? {}) };
			k.mahasiswa ??= [];
			k.komponen ??= [];
			this.kelas = k;
			this.statusSimpan = 'tersimpan';
		} catch (e) {
			this.galat = pesanGalat(e);
		} finally {
			this.memuatKelas = false;
		}
	}

	tutup() {
		void this.simpanSekarang();
		this.kelas = null;
	}

	/** Menulis kelas utuh (dipakai untuk kelas baru dan salinan). */
	async tulis(k: Kelas) {
		await setDoc(doc(this.koleksi(), k.id), k);
		await this.muatDaftar();
	}

	async hapus(id: string) {
		await deleteDoc(doc(this.koleksi(), id));
		if (this.kelas?.id === id) this.kelas = null;
		await this.muatDaftar();
	}

	/**
	 * Mengubah kelas yang sedang dibuka lalu menjadwalkan penyimpanan.
	 * Ditolak bila kelas terkunci, kecuali paksa (dipakai untuk membuka kunci).
	 */
	ubah(fn: (k: Kelas) => void, paksa = false): boolean {
		const k = this.kelas;
		if (!k) return false;
		if (k.terkunci && !paksa) return false;
		fn(k);
		k.diubah = Date.now();
		this.statusSimpan = 'belum';
		if (this.timer) clearTimeout(this.timer);
		this.timer = setTimeout(() => void this.simpanSekarang(), 700);
		return true;
	}

	async simpanSekarang() {
		if (this.timer) {
			clearTimeout(this.timer);
			this.timer = null;
		}
		if (!this.kelas || this.statusSimpan === 'tersimpan') return;
		const data = $state.snapshot(this.kelas) as Kelas;
		this.statusSimpan = 'menyimpan';
		try {
			await setDoc(doc(this.koleksi(), data.id), data);
			// Bila ada perubahan baru selama menyimpan, statusnya sudah 'belum' lagi
			if (this.statusSimpan === 'menyimpan') this.statusSimpan = 'tersimpan';
			const r = this.daftar.find((x) => x.id === data.id);
			if (r) Object.assign(r, { nama: data.nama, jumlahMahasiswa: data.mahasiswa.length, jumlahKomponen: data.komponen.length, diubah: data.diubah, terkunci: data.terkunci });
		} catch (e) {
			this.statusSimpan = 'gagal';
			this.galat = pesanGalat(e);
		}
	}
}

export function pesanGalat(e: unknown): string {
	const kode = (e as { code?: string })?.code ?? '';
	if (kode.includes('permission-denied')) return 'Akses ditolak oleh server. Coba keluar lalu masuk lagi.';
	if (kode.includes('unavailable')) return 'Tidak tersambung ke server. Perubahan disimpan lagi saat tersambung.';
	if (kode.includes('popup-closed') || kode.includes('cancelled-popup')) return 'Login dibatalkan.';
	if (kode.includes('unauthorized-domain')) return 'Domain ini belum diizinkan untuk login di Firebase Auth.';
	return e instanceof Error ? e.message : String(e);
}

export const appState = new Aplikasi();
