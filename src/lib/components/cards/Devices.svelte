<script lang="ts">
  import { tooltip } from '#lib/chart-style.js';
  import type { Filters } from '#lib/filters.js';
  import { compact, percent, unknown } from '#lib/format.js';
  import { drill } from '#lib/navigate.js';
  import type { Token } from '#lib/theme.svelte.js';
  import type { Ranked } from '#lib/types.js';
  import Card from '../Card.svelte';
  import Chart from '../Chart.svelte';
  import Switch from '../Switch.svelte';

  type Kind = 'browser' | 'os' | 'screen';

  let { data, filters }: { data: Promise<Record<Kind, Ranked[]>>; filters: Filters } = $props();

  let kind = $state<Kind>('browser');
  const slices = 5;

  function top(rows: Ranked[]) {
    const head = rows
      .slice(0, slices)
      .map((row) => ({ key: row.key, label: unknown(row.key), value: row.visitors }));
    const rest = rows.slice(slices).reduce((total, row) => total + row.visitors, 0);
    return rest ? [...head, { key: '', label: 'Other', value: rest, other: true }] : head;
  }

  function option(items: ReturnType<typeof top>, token: Token) {
    return {
      tooltip: tooltip(token, {
        trigger: 'item',
        formatter: (item: { name: string; value: number; percent: number }) =>
          `${item.name}: ${compact(item.value)} (${Math.round(item.percent)}%)`
      }),
      series: [
        {
          type: 'pie',
          radius: ['58%', '88%'],
          padAngle: 1.5,
          itemStyle: { borderRadius: 3 },
          label: { show: false },
          data: items.map((item, i) => ({
            name: item.label,
            value: item.value,
            itemStyle: { color: token(`ramp-${'other' in item ? 6 : i + 1}`) }
          }))
        }
      ]
    };
  }
</script>

<Card title="Devices" {data}>
  {#snippet actions()}
    <Switch
      label="Break devices down by"
      options={[
        ['browser', 'Browser'],
        ['os', 'OS'],
        ['screen', 'Screen']
      ]}
      bind:value={kind}
    />
  {/snippet}
  {#snippet children(devices)}
    {const items = $derived(top(devices[kind]))}
    {const total = $derived(items.reduce((sum, item) => sum + item.value, 0))}
    {#if items.length}
      <div class="split">
        <Chart
          label="Share of visitors by {kind}"
          option={(token) => option(items, token)}
          onpick={(item) => {
            const hit = items[item.dataIndex];
            if (hit && !('other' in hit)) drill(filters, kind, hit.key);
          }}
        />
        <ol>
          {#each items as item, i (item.label)}
            <li style:--swatch="var(--ramp-{'other' in item ? 6 : i + 1})">
              <span class="name">{item.label}</span>
              <span class="share">{percent(item.value / total)}</span>
            </li>
          {/each}
        </ol>
      </div>
    {:else}
      <p class="empty">Nothing in this range</p>
    {/if}
  {/snippet}
</Card>

<style>
  .split {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: center;
    gap: var(--space-3);
  }

  ol {
    display: grid;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--text-md);
  }

  li {
    display: flex;
    align-items: center;
    gap: var(--space-2);

    &::before {
      content: '';
      flex: none;
      width: 0.625rem;
      height: 0.625rem;
      border-radius: 3px;
      background: var(--swatch);
    }
  }

  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .share {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .empty {
    color: var(--text-muted);
    font-size: var(--text-md);
  }
</style>
