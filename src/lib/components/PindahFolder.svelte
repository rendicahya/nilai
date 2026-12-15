<script lang="ts">
	import * as Dialog from '$lib/components/ui/dialog';
	import { Button } from '$lib/components/ui/button';
	import { pohonFolder } from '$lib/domain/folder';
	import type { Folder } from '$lib/domain/types';
	import FolderIcon from '@lucide/svelte/icons/folder';
	import House from '@lucide/svelte/icons/house';

	let {
		open = $bindable(false),
		nama,
		folders,
		asal,
		larang = new Set<string>(),
		onpilih
	}: {
		open?: boolean;
		/** Nama item yang dipindah, untuk judul dialog. */
		nama: string;
		folders: Folder[];
		/** Lokasi item sekarang. */
		asal: string | null;
		/** Folder yang tidak boleh dipilih (folder itu sendiri dan subfoldernya). */
		larang?: Set<string>;
		onpilih: (tujuan: string | null) => Promise<void>;
	} = $props();

	let tujuan = $state<string | null>(null);
	let proses = $state(false);

	$effect(() => {
		if (open) tujuan = asal;
	});

	const pohon = $derived(pohonFolder(folders));

	async function simpan() {
		proses = true;
		try {
			await onpilih(tujuan);
			open = false;
		} finally {
			proses = false;
		}
	}
</script>

{#snippet pilihan(id: string | null, label: string, tingkat: number, nonaktif: boolean)}
	<button
		type="button"
		disabled={nonaktif}
		onclick={() => (tujuan = id)}
		class="flex w-full items-center gap-1.5 px-2 py-1 text-left disabled:opacity-40 {tujuan === id
			? 'bg-primary text-primary-foreground'
			: 'hover:bg-muted'}"
		style="padding-left: {0.5 + tingkat * 1.1}rem"
	>
		{#if id === null}<House class="size-3.5 shrink-0" />{:else}<FolderIcon class="size-3.5 shrink-0" />{/if}
		<span class="truncate">{label}</span>
		{#if id === asal}<span class="ml-auto shrink-0 text-[11px] opacity-70">lokasi sekarang</span>{/if}
	</button>
{/snippet}

<Dialog.Root bind:open>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>Pindahkan "{nama}"</Dialog.Title>
			<Dialog.Description>Pilih folder tujuan.</Dialog.Description>
		</Dialog.Header>
		<div class="max-h-72 overflow-y-auto border text-[13px]">
			{@render pilihan(null, 'Semua kelas (tingkat teratas)', 0, false)}
			{#each pohon as p (p.folder.id)}
				{@render pilihan(p.folder.id, p.folder.nama, p.tingkat + 1, larang.has(p.folder.id))}
			{/each}
		</div>
		<Dialog.Footer>
			<Button type="button" variant="outline" onclick={() => (open = false)}>Batal</Button>
			<Button type="button" disabled={proses || tujuan === asal} onclick={simpan}>Pindahkan</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
