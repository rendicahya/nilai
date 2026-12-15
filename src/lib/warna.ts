// Skala warna nilai seperti spreadsheet: 0 merah muda, 50 kuning muda, 100 hijau muda.
const STOP: [number, [number, number, number]][] = [
	[0, [0xf4, 0xcc, 0xcc]],
	[50, [0xff, 0xf2, 0xcc]],
	[100, [0xd9, 0xea, 0xd3]]
];

export function warnaNilai(v: number | null | undefined): string {
	if (v === null || v === undefined || Number.isNaN(v)) return '';
	const x = Math.min(100, Math.max(0, v));
	const [a, b] = x <= 50 ? [STOP[0], STOP[1]] : [STOP[1], STOP[2]];
	const t = (x - a[0]) / (b[0] - a[0]);
	const c = a[1].map((ca, i) => Math.round(ca + (b[1][i] - ca) * t));
	return `background-color: rgb(${c.join(',')})`;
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
