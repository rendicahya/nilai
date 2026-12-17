// Tema terang/gelap (disimpan di localStorage; bawaan mengikuti sistem) dan layar penuh.
// Kelas .dark dipasang lebih awal oleh skrip di index.html supaya tidak berkedip.
const KUNCI = 'nilai:tema';

export const tampilan = $state({
	gelap: document.documentElement.classList.contains('dark'),
	layarPenuh: !!document.fullscreenElement
});

export function alihkanTema() {
	tampilan.gelap = !tampilan.gelap;
	document.documentElement.classList.toggle('dark', tampilan.gelap);
	try {
		localStorage.setItem(KUNCI, tampilan.gelap ? 'gelap' : 'terang');
	} catch {
		// localStorage tidak tersedia: tema tetap berlaku untuk sesi ini
	}
}

export const bisaLayarPenuh = !!document.documentElement.requestFullscreen;

export async function alihkanLayarPenuh() {
	try {
		if (document.fullscreenElement) await document.exitFullscreen();
		else await document.documentElement.requestFullscreen();
	} catch {
		// ditolak browser; status disinkronkan oleh event di bawah
	}
}

document.addEventListener('fullscreenchange', () => {
	tampilan.layarPenuh = !!document.fullscreenElement;
});
