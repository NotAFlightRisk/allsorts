<script lang="ts">
  import { percent } from '#lib/format.js';
  import type { Goal } from '#lib/types.js';
  import BarList from '../BarList.svelte';
  import Card from '../Card.svelte';

  let { data }: { data: Promise<Goal[]> } = $props();
</script>

<Card title="Custom events" {data}>
  {#snippet children(goals)}
    <BarList
      column="Event"
      metric="Conversion · Visitors"
      items={goals.map((goal) => ({
        key: goal.name,
        label: goal.name,
        value: goal.visitors,
        note: percent(goal.rate)
      }))}
    />
  {/snippet}
</Card>
