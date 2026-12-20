<script lang="ts">
  import type { Filters } from '#lib/filters.js';
  import { percent } from '#lib/format.js';
  import { drill } from '#lib/navigate.js';
  import type { Entry } from '#lib/types.js';
  import BarList from '../BarList.svelte';
  import Card from '../Card.svelte';

  let { data, filters }: { data: Promise<Entry[]>; filters: Filters } = $props();
</script>

<Card title="Entry pages" {data}>
  {#snippet children(entries)}
    <BarList
      column="Page"
      metric="Bounce · Visits"
      items={entries.map((entry) => ({
        key: entry.path,
        label: entry.path,
        value: entry.visits,
        note: percent(entry.bounceRate)
      }))}
      onpick={(path) => drill(filters, 'entry', path)}
    />
  {/snippet}
</Card>
