<script lang="ts">
  import { tooltip } from '#lib/chart-style.js';
  import type { Filters } from '#lib/filters.js';
  import { compact, sourceName } from '#lib/format.js';
  import { drill, go } from '#lib/navigate.js';
  import { colourVar } from '#lib/palette.js';
  import type { Token } from '#lib/theme.svelte.js';
  import type { Pick, Ranked } from '#lib/types.js';
  import BarList from '../BarList.svelte';
  import Card from '../Card.svelte';
  import Chart from '../Chart.svelte';
  import Switch from '../Switch.svelte';

  interface Sources {
    list: Ranked[];
    flows: { source: string; site: number; visitors: number }[];
  }

  let {
    data,
    filters,
    single,
    domain
  }: {
    data: Promise<[Sources, Map<number, number>]>;
    filters: Filters;
    single: boolean;
    domain: (id: number) => string;
  } = $props();

  let view = $state<'flow' | 'list'>('flow');

  const shownSources = 8;
  const other = '*';

  function option(sources: Sources, colours: Map<number, number>, token: Token) {
    const top = new Set(sources.list.slice(0, shownSources).map((row) => row.key));
    const links = new Map<string, number>();
    for (const flow of sources.flows) {
      const from = `s:${top.has(flow.source) ? flow.source : other}`;
      const to = `t:${colours.get(flow.site) ? flow.site : other}`;
      links.set(`${from}>${to}`, (links.get(`${from}>${to}`) ?? 0) + flow.visitors);
    }
    const sizes = new Map<string, number>();
    for (const [link, value] of links) {
      for (const end of link.split('>')) sizes.set(end, (sizes.get(end) ?? 0) + value);
    }
    const total = [...links.values()].reduce((sum, value) => sum + value, 0);
    const roomy = (id: string) => sizes.get(id)! / total > 0.03;
    const node = (id: string) => {
      const [side, key] = [id[0], id.slice(2)];
      if (side === 's') {
        return {
          label: key === other ? 'Other sources' : sourceName(key),
          colour: token('ramp-2')
        };
      }
      return {
        label: key === other ? 'Other sites' : domain(Number(key)),
        colour: token(colourVar(colours.get(Number(key))))
      };
    };
    return {
      tooltip: tooltip(token, {
        trigger: 'item',
        formatter: (item: {
          dataType: string;
          name: string;
          data: { source: string; target: string; value: number };
        }) =>
          item.dataType === 'edge'
            ? `${node(item.data.source).label} to ${node(item.data.target).label}: ${compact(item.data.value)}`
            : node(item.name).label
      }),
      series: [
        {
          type: 'sankey',
          left: 0,
          right: 0,
          top: 4,
          bottom: 4,
          nodeWidth: 10,
          nodeGap: 6,
          draggable: false,
          emphasis: { focus: 'adjacency' },
          lineStyle: { color: 'gradient', opacity: 0.3, curveness: 0.5 },
          data: [...sizes.keys()].map((id) => ({
            name: id,
            itemStyle: { color: node(id).colour, borderWidth: 0 },
            label: {
              show: roomy(id),
              position: id.startsWith('s:') ? 'right' : 'left',
              formatter: () => node(id).label,
              color: token('text'),
              fontSize: 11
            }
          })),
          links: [...links].map(([link, value]) => {
            const [source, target] = link.split('>');
            return { source, target, value };
          })
        }
      ]
    };
  }

  function pick(item: Pick) {
    const ends =
      item.dataType === 'edge'
        ? Object.values(item.data as { source: string; target: string })
        : [item.name];
    const source = ends.find((end) => end.startsWith('s:'))?.slice(2);
    const site = ends.find((end) => end.startsWith('t:'))?.slice(2);
    go({
      ...filters,
      sites: site && site !== other ? [Number(site)] : filters.sites,
      dims: source && source !== other ? { ...filters.dims, source } : filters.dims
    });
  }
</script>

<Card title="Sources" {data} span={3}>
  {#snippet actions()}
    {#if !single}
      <Switch
        label="Show sources as"
        options={[
          ['flow', 'Flow'],
          ['list', 'List']
        ]}
        bind:value={view}
      />
    {/if}
  {/snippet}
  {#snippet children([sources, colours])}
    {#if single || view === 'list' || !sources.flows.length}
      <BarList
        column="Source"
        items={sources.list.map((row) => ({
          key: row.key,
          label: sourceName(row.key),
          value: row.visitors,
          before: row.before
        }))}
        onpick={(key) => drill(filters, 'source', key)}
      />
    {:else}
      <Chart
        tall
        label="Visitors flowing from each source to each site"
        option={(token) => option(sources, colours, token)}
        onpick={pick}
      />
    {/if}
  {/snippet}
</Card>
