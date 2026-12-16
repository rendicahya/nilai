// Folder yang isinya disembunyikan di pohon (Beranda dan sidebar kelas); disimpan di peramban ini saja.
import { SvelteSet } from 'svelte/reactivity';

const KUNCI = 'nilai.folderTertutup';

function muat(): string[] {
	try {
		const v = JSON.parse(localStorage.getItem(KUNCI) ?? '[]');
		return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
	} catch {
		return [];
	}
}

export const tertutup = new SvelteSet<string>(muat());

/** Dipanggil dari $effect komponen: menyimpan setiap kali isi set berubah. */
export function simpanTertutup() {
	const isi = JSON.stringify([...tertutup]);
	try {
		localStorage.setItem(KUNCI, isi);
	} catch {
		// penyimpanan peramban tidak tersedia; abaikan
	}
}

export function alihkanFolder(id: string) {
	if (tertutup.has(id)) tertutup.delete(id);
	else tertutup.add(id);
}
