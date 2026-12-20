<script lang="ts">
  import { change } from '#lib/format.js';

  let { now, before }: { now: number; before: number } = $props();

  const ratio = $derived(before ? (now - before) / before : 0);
</script>

<span class={['delta', { up: ratio > 0, down: ratio < 0 }]}>
  {before ? change(ratio) : now ? 'New' : '-'}
</span>

<style>
  .delta {
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
    color: var(--text-muted);
    white-space: nowrap;

    &.up {
      color: var(--up);
    }

    &.down {
      color: var(--down);
    }
  }
</style>
