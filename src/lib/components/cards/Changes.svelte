<script lang="ts">
  import { axisLabel, splitLine, tooltip } from '#lib/chart-style.js';
  import type { Filters } from '#lib/filters.js';
  import { compact, signed, sourceName } from '#lib/format.js';
  import { drill } from '#lib/navigate.js';
  import type { Token } from '#lib/theme.svelte.js';
  import type { Change } from '#lib/types.js';
  import Card from '../Card.svelte';
  import Chart from '../Chart.svelte';
  import Switch from '../Switch.svelte';

  let {
    data,
    filters,
    single,
    span = 3,
    domain
  }: {
    data: Promise<{ pages: Change[]; sources: Change[] }>;
    filters: Filters;
    single: boolean;
    span?: 2 | 3;
    domain: (id: number) => string;
  } = $props();

  let kind = $state<'pages' | 'sources'>('pages');

  const label = (item: Change) =>
    kind === 'sources'
      ? sourceName(item.key)
      : single
        ? item.key
        : `${domain(item.site!)}${item.key}`;

  function option(items: Change[], token: Token) {
    return {
      grid: { left: 0, right: 8, top: 0, bottom: 0, containLabel: true },
      tooltip: tooltip(token, {
        trigger: 'item',
        formatter: (item: { dataIndex: number }) => {
          const change = items[item.dataIndex];
          return `${label(change)}<br>${compact(change.before)} to ${compact(change.now)} visitors`;
        }
      }),
      xAxis: {
        type: 'value',
        axisLabel: {
          ...axisLabel(token),
          hideOverlap: true,
          formatter: (value: number) => signed(value)
        },
        splitLine: splitLine(token)
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: items.map(label),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: token('border-strong') } },
        axisLabel: { ...axisLabel(token), color: token('text'), width: 150, overflow: 'truncate' }
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 14,
          data: items.map((item) => ({
            value: item.now - item.before,
            itemStyle: {
              color: token(item.now > item.before ? 'up' : 'down'),
              borderRadius: item.now > item.before ? [0, 3, 3, 0] : [3, 0, 0, 3]
            }
          }))
        }
      ]
    };
  }
</script>

<Card title="Biggest changes" {data} {span}>
  {#snippet actions()}
    <Switch
      label="Show changes in"
      options={[
        ['pages', 'Pages'],
        ['sources', 'Sources']
      ]}
      bind:value={kind}
    />
  {/snippet}
  {#snippet children(changes)}
    {const items = $derived(changes[kind])}
    {#if items.length}
      <Chart
        tall
        label="{kind === 'pages' ? 'Pages' : 'Sources'} that gained or lost the most visitors"
        option={(token) => option(items, token)}
        onpick={(item) => {
          const change = items[item.dataIndex];
          if (kind === 'sources') drill(filters, 'source', change.key);
          else drill(filters, 'page', change.key, [change.site!]);
        }}
      />
    {:else}
      <p class="empty">No change from the period before</p>
    {/if}
  {/snippet}
</Card>

<style>
  .empty {
    color: var(--text-muted);
    font-size: var(--text-md);
  }
</style>
