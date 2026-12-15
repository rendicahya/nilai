# Nilai

Aplikasi web untuk mengelola nilai mahasiswa, versi web dari [nilai-spreadsheet](https://github.com/rendicahya/nilai-spreadsheet).
Rumus nilai dan batas nilai huruf disalin dari `Code.gs` di proyek tersebut.

**Alamat:** https://rendicahya.github.io/nilai/

## Fitur

- Daftar kelas per dosen (login Google). Data tersimpan di Firestore dan hanya bisa dibuka pemiliknya.
- Folder dan subfolder untuk mengelompokkan kelas (mis. prodi → tahun akademik). Kelas dan folder bisa dipindah lewat menu atau diseret; pencarian mencakup semua folder. Menghapus folder tidak menghapus kelas, isinya naik satu tingkat.
- Daftar mahasiswa: tempel dari Excel, NIM sebagai teks, NIM ganda ditandai.
- Komponen nilai:
  - **Nilai biasa** dengan subkomponen opsional. Nilai = jumlah subkomponen / banyak subkomponen, dengan sub kosong dihitung 0.
  - **Komponen tugas**: centang dikumpulkan/tidak, default tercentang. Nilai = tidak + (ya − tidak) × tercentang / jumlah tugas.
  - **Ujian pilihan ganda**: kunci per kode soal. Nilai = benar × 100 / jumlah soal.
  - **Remedial**: nilai terbaik atau rata-rata nilai awal dan remedial.
- Impor nilai dari Excel, dicocokkan per NIM. Skala 0–10 dikenali otomatis. Pratinjau menampilkan NIM tak terdaftar, NIM ganda, dan nilai tidak valid.
- Rekap: pilih dan urutkan komponen; komponen berawalan `#` tidak ikut kecuali dicentang.
  - Nilai akhir = Σ(nilai × bobot)/100 + adjust, dibatasi 0–100.
  - Nilai huruf diambil dari batas nilai yang bisa diubah.
  - Tersedia statistik dan baris Adjust.
- Distribusi: jumlah per nilai huruf, ringkasan kelulusan, sebaran per rentang 10, dan statistik per komponen.
- Periksa data, kunci nilai, salin struktur ke kelas baru, unduh CSV, dan cetak/PDF.

| Min | Max | Huruf |
|---:|---:|:---:|
| 80 | 100 | A |
| 75 | 80 | B+ |
| 69 | 75 | B |
| 60 | 69 | C+ |
| 55 | 60 | C |
| 50 | 55 | D+ |
| 44 | 50 | D |
| 0 | 44 | E |

## Pengembangan

```
npm install
cp .env.example .env.local   # isi konfigurasi web app Firebase
npm run dev
npm run check && npm test && npm run build
```

- Stack: Svelte 5, Vite, Tailwind, shadcn-svelte, Firebase (Auth + Firestore).
- Logika nilai ada di `src/lib/domain/` dan diuji di `nilai.test.ts`.

## Deploy

Setiap *push* ke `main` menjalankan `.github/workflows/deploy.yml`, yang melakukan *check*, tes, dan *build*, lalu menerbitkan ke GitHub Pages.

- Konfigurasi web app Firebase (`VITE_FIREBASE_*`) ada di `.env.production`. Nilai ini memang publik; akses data dibatasi oleh login Google dan `firestore.rules`.
- Untuk pengembangan lokal, salin `.env.example` ke `.env.local`.
- Aturan Firestore ada di `firestore.rules` dan di-*deploy* dengan `firebase deploy --only firestore:rules`.

## Lisensi

[MIT](LICENSE)
