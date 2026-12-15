<script lang="ts">
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import { buttonVariants } from '$lib/components/ui/button';
	import { dialogKonfirmasi as d } from '$lib/konfirmasi.svelte';
</script>

<AlertDialog.Root open={d.buka} onOpenChange={(o) => !o && d.jawab(false)}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>{d.opsi.judul}</AlertDialog.Title>
			<AlertDialog.Description class="whitespace-pre-line">{d.opsi.pesan}</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel onclick={() => d.jawab(false)}>Batal</AlertDialog.Cancel>
			<AlertDialog.Action
				class={d.opsi.bahaya ? buttonVariants({ variant: 'destructive' }) : ''}
				onclick={() => d.jawab(true)}>{d.opsi.tombol ?? 'Lanjutkan'}</AlertDialog.Action
			>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
