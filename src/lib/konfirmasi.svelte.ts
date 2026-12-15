// Dialog konfirmasi global: `if (await konfirmasi({...})) ...`
interface OpsiKonfirmasi {
	judul: string;
	pesan: string;
	tombol?: string;
	bahaya?: boolean;
}

class Konfirmasi {
	buka = $state(false);
	opsi = $state<OpsiKonfirmasi>({ judul: '', pesan: '' });
	private selesai: ((v: boolean) => void) | null = null;

	tanya(opsi: OpsiKonfirmasi): Promise<boolean> {
		this.selesai?.(false);
		this.opsi = opsi;
		this.buka = true;
		return new Promise((r) => (this.selesai = r));
	}

	jawab(v: boolean) {
		this.buka = false;
		this.selesai?.(v);
		this.selesai = null;
	}
}

export const dialogKonfirmasi = new Konfirmasi();
export const konfirmasi = (o: OpsiKonfirmasi) => dialogKonfirmasi.tanya(o);
