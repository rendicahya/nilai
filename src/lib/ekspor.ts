// Ekspor tabel ke CSV yang langsung terbuka benar di Excel berlokal Indonesia
// (pemisah titik koma, desimal koma, BOM UTF-8).
export type Sel = string | number | null | undefined;

function sel(v: Sel): string {
	if (v === null || v === undefined) return '';
	const s = typeof v === 'number' ? String(Math.round(v * 100) / 100).replace('.', ',') : v;
	return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function unduhJSON(namaFile: string, data: unknown) {
	unduhBlob(namaFile, new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
}

function unduhBlob(namaFile: string, blob: Blob) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = namaFile;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function unduhCSV(namaFile: string, baris: Sel[][]) {
	const isi = '﻿' + baris.map((r) => r.map(sel).join(';')).join('\r\n');
	unduhBlob(namaFile.replace(/[\\/:*?"<>|]+/g, '_') + '.csv', new Blob([isi], { type: 'text/csv;charset=utf-8' }));
}
