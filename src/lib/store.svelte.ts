// State aplikasi: login, daftar kelas, kelas yang sedang dibuka, dan penyimpanan ke Firestore.
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
	collection,
	deleteDoc,
	doc,
	getDoc,
	getDocs,
	onSnapshot,
	setDoc,
	updateDoc,
	writeBatch,
	type QuerySnapshot
} from 'firebase/firestore';
import { auth, db } from './firebase';
import type { DokKomponenPraktikum, Folder, Kelas, Komponen, Praktikum, UndanganAsisten } from './domain/types';
import { folderSah, keturunan } from './domain/folder';
import { hapusMahasiswa, idBaru } from './domain/kelas';
import { pengaturanRekapAwal } from './domain/nilai';
import { infoPraktikum, jsonStabil, normalisasiEmail, pidKelas, pisahKomponen, rencanaSimpan } from './domain/praktikum';
import { rencanaPindahMahasiswa, type RencanaPindah } from './domain/pindahMahasiswa';

/** Rencana pindah mahasiswa beserta data yang dibutuhkan untuk menulis komponen praktikum kelas tujuan. */
export interface PindahSiap extends RencanaPindah {
	pid: string;
	adaPraktikum: boolean;
	tersimpan: Map<string, string>;
	dibuat: Map<string, number>;
}

export interface RingkasKelas {
	id: string;
	nama: string;
	paralel: string | null;
	jumlahMahasiswa: number;
	jumlahKomponen: number;
	diubah: number;
	terkunci: boolean;
	folder: string | null;
}

type StatusSimpan = 'tersimpan' | 'menyimpan' | 'belum' | 'gagal';

/** dosen: membuka kelas sendiri. asisten: membuka praktikum kelas dosen lain (hanya komponen praktikum). */
export type Peran = 'dosen' | 'asisten';

class Aplikasi {
	user = $state<User | null>(null);
	authSiap = $state(false);
	daftar = $state<RingkasKelas[]>([]);
	folders = $state<Folder[]>([]);
	/** Kelas yang praktikumnya diasisteni pengguna ini. */
	daftarAsisten = $state<UndanganAsisten[]>([]);
	memuatDaftar = $state(false);
	kelas = $state<Kelas | null>(null);
	peran = $state<Peran>('dosen');
	/** Dokumen praktikum kelas yang dibuka; null bila kelas belum punya praktikum. */
	praktikum = $state<Praktikum | null>(null);
	/** Id dokumen praktikum kelas yang dibuka (ada walau praktikumnya belum dibuat). */
	pid = $state<string | null>(null);
	memuatKelas = $state(false);
	statusSimpan = $state<StatusSimpan>('tersimpan');
	galat = $state<string | null>(null);
	/** Folder yang disorot di pohon Beranda; tempat kelas/folder baru dibuat. */
	folderDipilih = $state<string | null>(null);

	private timer: ReturnType<typeof setTimeout> | null = null;
	/** 'k:<kelasId>' atau 'p:<pid>': apa yang sedang dibuka */
	private terbuka: string | null = null;
	/** Komponen praktikum versi terakhir yang tersimpan/diterima (JSON stabil), per id */
	private tersimpanPrak = new Map<string, string>();
	private dibuatPrak = new Map<string, number>();
	/** Info kelas (nama, mahasiswa, kunci) yang terakhir disalin ke dokumen praktikum */
	private infoPrakTersimpan = '';
	private langganan: (() => void)[] = [];

	mulai() {
		if (!auth) {
			this.authSiap = true;
			return;
		}
		onAuthStateChanged(auth, (u) => {
			this.user = u;
			this.authSiap = true;
			this.hentikanLangganan();
			this.kelas = null;
			this.terbuka = null;
			if (u) void this.muatDaftar();
			else {
				this.daftar = [];
				this.folders = [];
				this.daftarAsisten = [];
			}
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
		this.hentikanLangganan();
		if (auth) await signOut(auth);
	}

	/** Awal rute halaman kelas yang sedang dibuka, mis. "/kelas/abc" atau "/praktikum/uid_abc". */
	get akar(): string {
		if (this.peran === 'asisten' && this.pid) return `/praktikum/${this.pid}`;
		return `/kelas/${this.kelas?.id ?? ''}`;
	}

	private get emailku(): string {
		return normalisasiEmail(this.user?.email ?? '');
	}

	private koleksi() {
		if (!db || !this.user) throw new Error('Belum masuk.');
		return collection(db, 'users', this.user.uid, 'kelas');
	}

	private koleksiFolder() {
		if (!db || !this.user) throw new Error('Belum masuk.');
		return collection(db, 'users', this.user.uid, 'folder');
	}

	private dokPraktikum(pid: string) {
		if (!db) throw new Error('Belum masuk.');
		return doc(db, 'praktikum', pid);
	}

	private koleksiKomponenPrak(pid: string) {
		if (!db) throw new Error('Belum masuk.');
		return collection(db, 'praktikum', pid, 'komponen');
	}

	private dokUndangan(email: string, pid: string) {
		if (!db) throw new Error('Belum masuk.');
		return doc(db, 'asisten', email, 'kelas', pid);
	}

	async muatDaftar() {
		this.memuatDaftar = true;
		try {
			const [snap, snapFolder, snapAsisten] = await Promise.all([
				getDocs(this.koleksi()),
				// Gagal memuat folder tidak boleh membuat daftar kelas ikut gagal
				getDocs(this.koleksiFolder()).catch((e) => {
					this.galat = pesanGalat(e);
					return null;
				}),
				this.emailku && db
					? getDocs(collection(db, 'asisten', this.emailku, 'kelas')).catch((e) => {
							console.warn('Daftar praktikum asisten tidak bisa dimuat', e);
							return null;
						})
					: null
			]);
			if (snapFolder) this.folders = snapFolder.docs.map((d) => ({ ...(d.data() as Folder), id: d.id }));
			this.daftarAsisten = snapAsisten ? snapAsisten.docs.map((d) => ({ ...(d.data() as UndanganAsisten), pid: d.id })) : [];
			this.daftar = snap.docs
				.map((d) => {
					const k = d.data() as Kelas;
					return {
						id: d.id,
						nama: k.nama,
						paralel: k.paralel ?? null,
						jumlahMahasiswa: k.mahasiswa?.length ?? 0,
						jumlahKomponen: k.komponen?.length ?? 0,
						diubah: k.diubah ?? 0,
						terkunci: !!k.terkunci,
						folder: k.folder ?? null
					};
				})
				.sort((a, b) => b.diubah - a.diubah);
		} catch (e) {
			this.galat = pesanGalat(e);
		} finally {
			this.memuatDaftar = false;
		}
	}

	async buatFolder(nama: string, induk: string | null): Promise<Folder> {
		const f: Folder = { id: idBaru(), nama: nama.trim(), induk, dibuat: Date.now() };
		await setDoc(doc(this.koleksiFolder(), f.id), f);
		this.folders.push(f);
		return f;
	}

	async gantiNamaFolder(id: string, nama: string) {
		await updateDoc(doc(this.koleksiFolder(), id), { nama: nama.trim() });
		const f = this.folders.find((x) => x.id === id);
		if (f) f.nama = nama.trim();
	}

	async pindahFolder(id: string, induk: string | null) {
		if (induk && keturunan(this.folders, id).has(induk)) throw new Error('Folder tidak bisa dipindah ke dalam dirinya sendiri.');
		await updateDoc(doc(this.koleksiFolder(), id), { induk });
		const f = this.folders.find((x) => x.id === id);
		if (f) f.induk = induk;
	}

	async pindahKelas(id: string, folder: string | null) {
		await updateDoc(doc(this.koleksi(), id), { folder });
		const r = this.daftar.find((x) => x.id === id);
		if (r) r.folder = folder;
		if (this.kelas?.id === id && this.peran === 'dosen') this.kelas.folder = folder;
	}

	/** Menghapus folder; isinya (subfolder dan kelas) naik ke folder induknya, tidak ikut terhapus. */
	async hapusFolder(id: string) {
		if (!db) return;
		const f = this.folders.find((x) => x.id === id);
		const induk = folderSah(this.folders, f?.induk);
		const anakFolder = this.folders.filter((x) => x.induk === id);
		const anakKelas = this.daftar.filter((x) => x.folder === id);
		const batch = writeBatch(db);
		for (const x of anakFolder) batch.update(doc(this.koleksiFolder(), x.id), { induk });
		for (const x of anakKelas) batch.update(doc(this.koleksi(), x.id), { folder: induk });
		batch.delete(doc(this.koleksiFolder(), id));
		await batch.commit();
		for (const x of anakFolder) x.induk = induk;
		for (const x of anakKelas) x.folder = induk;
		this.folders = this.folders.filter((x) => x.id !== id);
	}

	/** Membaca satu kelas utuh tanpa membukanya (mis. untuk disalin strukturnya). Tanpa komponen praktikum. */
	async ambil(id: string): Promise<Kelas> {
		const snap = await getDoc(doc(this.koleksi(), id));
		if (!snap.exists()) throw new Error('Kelas tidak ditemukan.');
		const k = snap.data() as Kelas;
		k.rekap = { ...pengaturanRekapAwal(), ...(k.rekap ?? {}) };
		k.mahasiswa ??= [];
		k.komponen ??= [];
		return k;
	}

	private hentikanLangganan() {
		for (const f of this.langganan) f();
		this.langganan = [];
		this.tersimpanPrak = new Map();
		this.dibuatPrak = new Map();
		this.infoPrakTersimpan = '';
		this.praktikum = null;
		this.pid = null;
	}

	/** Membuka kelas sendiri sebagai dosen, beserta komponen praktikumnya bila ada. */
	async buka(id: string) {
		if (this.terbuka === `k:${id}`) return;
		await this.simpanSekarang();
		this.hentikanLangganan();
		this.terbuka = `k:${id}`;
		this.memuatKelas = true;
		this.kelas = null;
		this.peran = 'dosen';
		try {
			const k = await this.ambil(id);
			const pid = pidKelas(this.user!.uid, id);
			// Aturan Firestore lama (sebelum ada praktikum) menolak bacaan ini; kelas tetap bisa dibuka
			const snap = await getDoc(this.dokPraktikum(pid)).catch((e) => {
				console.warn('Praktikum tidak bisa dibaca', e);
				return null;
			});
			if (this.terbuka !== `k:${id}`) return;
			this.kelas = k;
			this.statusSimpan = 'tersimpan';
			this.pid = pid;
			if (snap?.exists()) {
				this.praktikum = snap.data() as Praktikum;
				this.infoPrakTersimpan = jsonStabil(infoPraktikum(k));
				await this.langganKomponenPrak(pid);
			}
		} catch (e) {
			this.galat = pesanGalat(e);
		} finally {
			this.memuatKelas = false;
		}
	}

	/** Membuka praktikum kelas dosen lain sebagai asisten: hanya mahasiswa dan komponen praktikum. */
	async bukaPraktikum(pid: string) {
		if (this.terbuka === `p:${pid}`) return;
		await this.simpanSekarang();
		this.hentikanLangganan();
		this.terbuka = `p:${pid}`;
		this.memuatKelas = true;
		this.kelas = null;
		this.peran = 'asisten';
		try {
			const snap = await getDoc(this.dokPraktikum(pid));
			if (!snap.exists()) throw new Error('Praktikum tidak ditemukan.');
			if (this.terbuka !== `p:${pid}`) return;
			const p = snap.data() as Praktikum;
			this.pid = pid;
			this.praktikum = p;
			this.kelas = {
				id: p.kelasId,
				nama: p.nama,
				paralel: p.paralel,
				dibuat: 0,
				diubah: p.diubah,
				mahasiswa: p.mahasiswa ?? [],
				komponen: [],
				rekap: pengaturanRekapAwal(),
				terkunci: !!p.terkunci,
				folder: null
			};
			this.statusSimpan = 'tersimpan';
			await this.langganKomponenPrak(pid);
			// Perubahan dari dosen (daftar mahasiswa, kunci, dicabutnya akses) langsung terlihat
			this.langganan.push(
				onSnapshot(
					this.dokPraktikum(pid),
					(s) => {
						const k = this.kelas;
						if (!k || this.terbuka !== `p:${pid}`) return;
						if (!s.exists()) {
							this.galat = 'Praktikum ini sudah dihapus oleh dosen.';
							return;
						}
						const d = s.data() as Praktikum;
						this.praktikum = d;
						k.nama = d.nama;
						k.paralel = d.paralel;
						k.terkunci = !!d.terkunci;
						if (jsonStabil(d.mahasiswa) !== jsonStabil($state.snapshot(k.mahasiswa))) k.mahasiswa = d.mahasiswa ?? [];
					},
					(e) => (this.galat = pesanGalat(e))
				)
			);
		} catch (e) {
			this.galat = pesanGalat(e);
		} finally {
			this.memuatKelas = false;
		}
	}

	/** Berlangganan komponen praktikum; selesai setelah data pertama diterima. */
	private langganKomponenPrak(pid: string): Promise<void> {
		const kunci = this.terbuka;
		return new Promise((selesai) => {
			let pertama = true;
			const beres = () => {
				if (pertama) {
					pertama = false;
					selesai();
				}
			};
			this.langganan.push(
				onSnapshot(
					this.koleksiKomponenPrak(pid),
					(snap) => {
						if (this.terbuka === kunci) this.terapkanKomponenPrak(snap);
						beres();
					},
					(e) => {
						this.galat = pesanGalat(e);
						beres();
					}
				)
			);
		});
	}

	/**
	 * Menggabungkan perubahan komponen praktikum dari server. Komponen yang sedang diubah di sini
	 * (belum tersimpan) tidak ditimpa; perubahan lokal itu yang akan tersimpan.
	 */
	private terapkanKomponenPrak(snap: QuerySnapshot) {
		const k = this.kelas;
		if (!k) return;
		for (const ch of snap.docChanges()) {
			if (ch.doc.metadata.hasPendingWrites) continue;
			const id = ch.doc.id;
			const i = k.komponen.findIndex((x) => x.id === id);
			const tersimpan = this.tersimpanPrak.get(id);
			const kotor = i >= 0 ? jsonStabil($state.snapshot(k.komponen[i])) !== tersimpan : tersimpan !== undefined;
			if (ch.type === 'removed') {
				this.tersimpanPrak.delete(id);
				this.dibuatPrak.delete(id);
				if (!kotor && i >= 0) k.komponen.splice(i, 1);
				continue;
			}
			const d = ch.doc.data() as DokKomponenPraktikum;
			const remote = { ...d.komponen, id, praktikum: true } as Komponen;
			this.tersimpanPrak.set(id, jsonStabil(remote));
			this.dibuatPrak.set(id, d.dibuat ?? 0);
			if (kotor) continue;
			if (i >= 0) k.komponen[i] = remote;
			else {
				// Urut menurut waktu dibuat, setelah komponen milik dosen
				const dibuat = d.dibuat ?? 0;
				const j = k.komponen.findIndex((x) => x.praktikum && (this.dibuatPrak.get(x.id) ?? 0) > dibuat);
				if (j < 0) k.komponen.push(remote);
				else k.komponen.splice(j, 0, remote);
			}
		}
	}

	tutup() {
		// simpanSekarang mengambil salinan data secara sinkron, jadi aman langsung ditutup
		void this.simpanSekarang();
		this.hentikanLangganan();
		this.kelas = null;
		this.terbuka = null;
	}

	/** Menulis kelas utuh (dipakai untuk kelas baru dan salinan). */
	async tulis(k: Kelas) {
		await setDoc(doc(this.koleksi(), k.id), { ...k, komponen: pisahKomponen(k.komponen).milik });
		await this.muatDaftar();
	}

	async hapus(id: string) {
		await this.hapusPraktikum(id);
		await deleteDoc(doc(this.koleksi(), id));
		if (this.kelas?.id === id && this.peran === 'dosen') {
			this.hentikanLangganan();
			this.kelas = null;
			this.terbuka = null;
		}
		await this.muatDaftar();
	}

	/** Menghapus praktikum sebuah kelas (komponen, undangan asisten, dokumennya) bila ada. */
	private async hapusPraktikum(kelasId: string) {
		if (!db || !this.user) return;
		const pid = pidKelas(this.user.uid, kelasId);
		const snap = await getDoc(this.dokPraktikum(pid)).catch(() => null);
		if (!snap?.exists()) return;
		const p = snap.data() as Praktikum;
		const komp = await getDocs(this.koleksiKomponenPrak(pid));
		const batch = writeBatch(db);
		for (const d of komp.docs) batch.delete(d.ref);
		for (const e of p.asisten ?? []) batch.delete(this.dokUndangan(e, pid));
		batch.delete(this.dokPraktikum(pid));
		await batch.commit();
	}

	/**
	 * Mengubah kelas yang sedang dibuka lalu menjadwalkan penyimpanan.
	 * Ditolak bila kelas terkunci, kecuali paksa (dipakai untuk membuka kunci).
	 */
	ubah(fn: (k: Kelas) => void, paksa = false): boolean {
		const k = this.kelas;
		if (!k) return false;
		if (k.terkunci && !paksa) return false;
		if (paksa && this.peran === 'asisten') return false;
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
		// Semua yang dibutuhkan diambil sekarang (sinkron), karena kelas bisa ditutup/diganti selama menunggu
		const data = $state.snapshot(this.kelas) as Kelas;
		const peran = this.peran;
		const pid = this.pid;
		const prak = this.praktikum ? ($state.snapshot(this.praktikum) as Praktikum) : null;
		const jejak = { tersimpan: this.tersimpanPrak, dibuat: this.dibuatPrak, info: this.infoPrakTersimpan };
		const { milik, praktikum } = pisahKomponen(data.komponen);
		this.statusSimpan = 'menyimpan';
		try {
			if (peran === 'dosen') await setDoc(doc(this.koleksi(), data.id), { ...data, komponen: milik });
			if (pid && prak) {
				const info = await this.simpanPraktikum(pid, prak, data, praktikum, peran, jejak);
				if (this.pid === pid) this.infoPrakTersimpan = info;
			}
			// Bila ada perubahan baru selama menyimpan, statusnya sudah 'belum' lagi
			if (this.statusSimpan === 'menyimpan') this.statusSimpan = 'tersimpan';
			const r = peran === 'dosen' ? this.daftar.find((x) => x.id === data.id) : undefined;
			if (r) Object.assign(r, { nama: data.nama, paralel: data.paralel ?? null, jumlahMahasiswa: data.mahasiswa.length, jumlahKomponen: milik.length, diubah: data.diubah, terkunci: data.terkunci });
		} catch (e) {
			this.statusSimpan = 'gagal';
			this.galat = pesanGalat(e);
		}
	}

	/** Menulis komponen praktikum yang berubah; dosen juga menyalin nama, mahasiswa, dan kunci kelas. */
	private async simpanPraktikum(
		pid: string,
		prak: Praktikum,
		data: Kelas,
		komponen: Komponen[],
		peran: Peran,
		jejak: { tersimpan: Map<string, string>; dibuat: Map<string, number>; info: string }
	): Promise<string> {
		if (!db) return jejak.info;
		const rencana = rencanaSimpan(komponen, jejak.tersimpan);
		const batch = writeBatch(db);
		let ada = false;
		const now = Date.now();
		for (const k of rencana.tulis) {
			const dibuat = jejak.dibuat.get(k.id) ?? now;
			jejak.dibuat.set(k.id, dibuat);
			const dok: DokKomponenPraktikum = { komponen: { ...k, praktikum: true }, dibuat, diubah: now, oleh: this.emailku };
			batch.set(doc(this.koleksiKomponenPrak(pid), k.id), dok);
			ada = true;
		}
		for (const id of rencana.hapus) {
			batch.delete(doc(this.koleksiKomponenPrak(pid), id));
			ada = true;
		}
		let info = jejak.info;
		if (peran === 'dosen') {
			const i = infoPraktikum(data);
			info = jsonStabil(i);
			if (info !== jejak.info) {
				batch.update(this.dokPraktikum(pid), { ...i, diubah: now });
				const undangan: Partial<UndanganAsisten> = { nama: i.nama, paralel: i.paralel, terkunci: i.terkunci, diubah: now };
				for (const e of prak.asisten) batch.set(this.dokUndangan(e, pid), undangan, { merge: true });
				ada = true;
			}
		}
		if (ada) await batch.commit();
		for (const [id, j] of rencana.tersimpan) jejak.tersimpan.set(id, j);
		for (const id of rencana.hapus) {
			jejak.tersimpan.delete(id);
			jejak.dibuat.delete(id);
		}
		return info;
	}

	/**
	 * Menyusun pemindahan mahasiswa dari kelas yang sedang dibuka ke kelas lain (belum menulis apa pun).
	 * Komponen praktikum kelas tujuan ikut dibaca supaya nilai praktikum juga bisa dipindah.
	 */
	async siapkanPindahMahasiswa(tujuanId: string, ids: string[]): Promise<PindahSiap> {
		const asal = this.kelas;
		if (!db || !this.user || !asal || this.peran !== 'dosen') throw new Error('Kelas belum dibuka.');
		if (tujuanId === asal.id) throw new Error('Kelas tujuan sama dengan kelas ini.');
		const tujuan = await this.ambil(tujuanId);
		if (tujuan.terkunci) throw new Error('Kelas tujuan terkunci.');
		const pid = pidKelas(this.user.uid, tujuanId);
		const snapP = await getDoc(this.dokPraktikum(pid)).catch(() => null);
		const adaPraktikum = !!snapP?.exists();
		const tersimpan = new Map<string, string>();
		const dibuat = new Map<string, number>();
		if (adaPraktikum) {
			const snap = await getDocs(this.koleksiKomponenPrak(pid));
			const docs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as DokKomponenPraktikum) })).sort((x, y) => (x.dibuat ?? 0) - (y.dibuat ?? 0));
			for (const d of docs) {
				const k = { ...d.komponen, id: d.id, praktikum: true } as Komponen;
				tujuan.komponen.push(k);
				tersimpan.set(d.id, jsonStabil(k));
				dibuat.set(d.id, d.dibuat ?? 0);
			}
		}
		const rencana = rencanaPindahMahasiswa($state.snapshot(asal) as Kelas, tujuan, ids);
		return { ...rencana, pid, adaPraktikum, tersimpan, dibuat };
	}

	/** Menulis kelas tujuan lalu menghapus mahasiswa yang dipindah dari kelas yang sedang dibuka. */
	async pindahkanMahasiswa(r: PindahSiap) {
		const asal = this.kelas;
		if (!db || !asal || this.peran !== 'dosen') throw new Error('Kelas belum dibuka.');
		if (asal.terkunci) throw new Error('Kelas ini terkunci.');
		const now = Date.now();
		const t = { ...r.tujuan, diubah: now };
		const { milik, praktikum } = pisahKomponen(t.komponen);
		const batch = writeBatch(db);
		batch.set(doc(this.koleksi(), t.id), { ...t, komponen: milik });
		if (r.adaPraktikum) {
			for (const k of rencanaSimpan(praktikum, r.tersimpan).tulis) {
				const dok: DokKomponenPraktikum = { komponen: { ...k, praktikum: true }, dibuat: r.dibuat.get(k.id) ?? now, diubah: now, oleh: this.emailku };
				batch.set(doc(this.koleksiKomponenPrak(r.pid), k.id), dok);
			}
			batch.update(this.dokPraktikum(r.pid), { ...infoPraktikum(t), diubah: now });
		}
		await batch.commit();
		const row = this.daftar.find((x) => x.id === t.id);
		if (row) Object.assign(row, { jumlahMahasiswa: t.mahasiswa.length, diubah: now });
		this.ubah((k) => hapusMahasiswa(k, r.dipindah));
		await this.simpanSekarang();
	}

	/** Dosen menambah asisten praktikum ke kelas yang sedang dibuka (membuat praktikumnya bila belum ada). */
	async tambahAsisten(email: string) {
		const k = this.kelas;
		if (!db || !this.user || !k || this.peran !== 'dosen') return;
		const e = normalisasiEmail(email);
		await this.simpanSekarang();
		const pid = pidKelas(this.user.uid, k.id);
		const now = Date.now();
		const info = infoPraktikum($state.snapshot(k) as Kelas);
		const namaDosen = this.user.displayName || this.user.email || '';
		const lama = this.praktikum;
		const asisten = [...(lama?.asisten ?? []), e];
		const batch = writeBatch(db);
		const p: Praktikum = lama
			? { ...lama, ...info, asisten, diubah: now }
			: { pemilik: this.user.uid, kelasId: k.id, ...info, namaDosen, asisten, diubah: now };
		batch.set(this.dokPraktikum(pid), p);
		const u: UndanganAsisten = { pid, nama: info.nama, paralel: info.paralel, namaDosen: p.namaDosen, terkunci: info.terkunci, diubah: now };
		batch.set(this.dokUndangan(e, pid), u);
		await batch.commit();
		this.pid = pid;
		this.praktikum = p;
		this.infoPrakTersimpan = jsonStabil(info);
		if (!lama) await this.langganKomponenPrak(pid);
	}

	async hapusAsisten(email: string) {
		const p = this.praktikum;
		if (!db || !p || !this.pid || this.peran !== 'dosen') return;
		const asisten = p.asisten.filter((x) => x !== email);
		const batch = writeBatch(db);
		batch.update(this.dokPraktikum(this.pid), { asisten, diubah: Date.now() });
		batch.delete(this.dokUndangan(email, this.pid));
		await batch.commit();
		this.praktikum = { ...p, asisten };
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
