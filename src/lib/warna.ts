// Skala warna nilai seperti spreadsheet: 0 merah muda, 50 kuning muda, 100 hijau muda.
// Warna ujung diambil dari variabel CSS (--skala-*) supaya ikut tema terang/gelap.
export function warnaNilai(v: number | null | undefined): string {
	if (v === null || v === undefined || Number.isNaN(v)) return '';
	const x = Math.min(100, Math.max(0, v));
	const [a, b] = x <= 50 ? ['--skala-0', '--skala-50'] : ['--skala-50', '--skala-100'];
	const t = Math.round(((x <= 50 ? x : x - 50) / 50) * 100);
	return `background-color: color-mix(in srgb, var(${a}) ${100 - t}%, var(${b}))`;
}

const HURUF: Record<string, string> = {
	A: '--grade-a',
	'B+': '--grade-bp',
	B: '--grade-b',
	'C+': '--grade-cp',
	C: '--grade-c',
	'D+': '--grade-dp',
	D: '--grade-d',
	E: '--grade-e'
};

export function warnaHuruf(h: string): string {
	const v = HURUF[h];
	return v ? `background-color: var(${v})` : '';
}
