<script lang="ts">
	// Sel input nilai 0–100 bergaya spreadsheet. Enter/↓ pindah ke baris berikutnya, ↑ ke atas.
	import { toast } from 'svelte-sonner';
	import { parseNilai } from '$lib/domain/impor';

	let {
		value,
		onsimpan,
		baris,
		kolom,
		disabled = false,
		maks = 100,
		min = 0,
		ontempel
	}: {
		value: number | undefined;
		onsimpan: (v: number | undefined) => void;
		baris: number;
		kolom: string;
		disabled?: boolean;
		maks?: number;
		min?: number;
		/** Dipanggil saat menempel beberapa baris sekaligus (mis. satu kolom dari Excel). */
		ontempel?: (baris: number, nilai: string[]) => void;
	} = $props();

	function tempel(e: ClipboardEvent) {
		const t = e.clipboardData?.getData('text') ?? '';
		if (!ontempel || !/[\r\n]/.test(t.trim())) return;
		e.preventDefault();
		const rows = t.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n').map((r) => r.split('\t')[0].trim());
		ontempel(baris, rows);
	}

	const tampil = (v: number | undefined) => (v === undefined ? '' : String(v).replace('.', ','));
	let teks = $state('');
	let fokus = $state(false);
	$effect(() => {
		if (!fokus) teks = tampil(value);
	});

	function simpan() {
		const s = teks.trim();
		if (s === '') {
			if (value !== undefined) onsimpan(undefined);
			return;
		}
		const n = parseNilai(s);
		if (n === null || n < min || n > maks) {
			toast.error(`Nilai harus antara ${min} dan ${maks}`);
			teks = tampil(value);
			return;
		}
		const bulat = Math.round(n * 100) / 100;
		if (bulat !== value) onsimpan(bulat);
		teks = tampil(bulat);
	}

	function pindah(el: HTMLInputElement, arah: number) {
		const tabel = el.closest('table');
		const next = tabel?.querySelector<HTMLInputElement>(`input[data-kolom="${CSS.escape(kolom)}"][data-baris="${baris + arah}"]`);
		if (next) {
			next.focus();
			next.select();
		}
	}

	function tombol(e: KeyboardEvent) {
		const el = e.currentTarget as HTMLInputElement;
		if (e.key === 'Enter' || e.key === 'ArrowDown') {
			e.preventDefault();
			simpan();
			pindah(el, 1);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			simpan();
			pindah(el, -1);
		} else if (e.key === 'Escape') {
			teks = tampil(value);
			el.blur();
		}
	}
</script>

<input
	type="text"
	inputmode="decimal"
	autocomplete="off"
	data-baris={baris}
	data-kolom={kolom}
	{disabled}
	bind:value={teks}
	onfocus={(e) => {
		fokus = true;
		(e.currentTarget as HTMLInputElement).select();
	}}
	onblur={() => {
		fokus = false;
		simpan();
	}}
	onkeydown={tombol}
	onpaste={tempel}
/>
