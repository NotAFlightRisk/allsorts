<script lang="ts">
  import { axisLabel, splitLine, tooltip } from '#lib/chart-style.js';
  import { compact, duration, percent } from '#lib/format.js';
  import { go } from '#lib/navigate.js';
  import type { Filters } from '#lib/filters.js';
  import { colourVar } from '#lib/palette.js';
  import type { Token } from '#lib/theme.svelte.js';
  import Card from '../Card.svelte';
  import Chart from '../Chart.svelte';

  interface Engagement {
    site: number;
    visits: number;
    bounceRate: number;
    duration: number;
  }

  let {
    data,
    filters,
    domain
  }: {
    data: Promise<[Engagement[], Map<number, number>]>;
    filters: Filters;
    domain: (id: number) => string;
  } = $props();

  function option(sites: Engagement[], colours: Map<number, number>, token: Token) {
    const most = Math.max(1, ...sites.map((site) => site.visits));
    return {
      grid: { left: 24, right: 12, top: 12, bottom: 28, containLabel: true },
      tooltip: tooltip(token, {
        formatter: (item: { data: { site: Engagement } }) => {
          const site = item.data.site;
          return `${domain(site.site)}<br>${compact(site.visits)} visits, ${percent(site.bounceRate)} bounce, ${duration(site.duration)}`;
        }
      }),
      xAxis: {
        type: 'value',
        name: 'Visit length',
        nameLocation: 'middle',
        nameGap: 24,
        nameTextStyle: axisLabel(token),
        axisLabel: { ...axisLabel(token), formatter: (value: number) => duration(value) },
        splitLine: splitLine(token)
      },
      yAxis: {
        type: 'value',
        name: 'Bounce rate',
        nameLocation: 'middle',
        nameGap: 36,
        nameTextStyle: axisLabel(token),
        min: 0,
        max: 1,
        axisLabel: { ...axisLabel(token), formatter: (value: number) => percent(value) },
        splitLine: splitLine(token)
      },
      series: [
        {
          type: 'scatter',
          data: sites.map((site) => ({
            value: [site.duration, site.bounceRate],
            site,
            symbolSize: 6 + Math.sqrt(site.visits / most) * 38,
            itemStyle: { color: token(colourVar(colours.get(site.site))), opacity: 0.85 }
          })),
          emphasis: { itemStyle: { opacity: 1, borderColor: token('text'), borderWidth: 1 } }
        }
      ]
    };
  }
</script>

<Card title="Engagement" {data} span={3}>
  {#snippet children([sites, colours])}
    <Chart
      tall
      label="Bounce rate against visit length for each site, sized by visits"
      option={(token) => option(sites, colours, token)}
      onpick={(item) => {
        const site = (item.data as { site: Engagement }).site.site;
        go({ ...filters, sites: [site] });
      }}
    />
  {/snippet}
</Card>
