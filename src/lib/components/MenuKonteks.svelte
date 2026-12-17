<script lang="ts">
	// Menu klik kanan untuk satu baris pohon; isi menu dihitung saat dibuka.
	import * as ContextMenu from '$lib/components/ui/context-menu';
	import type { Snippet } from 'svelte';
	import type { Aksi } from '$lib/components/AksiPohon.svelte';

	let {
		judul,
		aksi,
		children
	}: { judul: string; aksi: () => Aksi[]; children: Snippet<[Record<string, unknown>]> } = $props();
</script>

<ContextMenu.Root>
	<ContextMenu.Trigger>
		{#snippet child({ props })}
			{@render children(props)}
		{/snippet}
	</ContextMenu.Trigger>
	<ContextMenu.Content class="min-w-44">
		<ContextMenu.Label class="text-muted-foreground max-w-64 truncate">{judul}</ContextMenu.Label>
		<ContextMenu.Separator />
		{#each aksi() as a, i (i)}
			{#if a === '-'}
				<ContextMenu.Separator />
			{:else}
				<ContextMenu.Item variant={a.bahaya ? 'destructive' : 'default'} onclick={a.jalankan}>{a.label}</ContextMenu.Item>
			{/if}
		{/each}
	</ContextMenu.Content>
</ContextMenu.Root>
