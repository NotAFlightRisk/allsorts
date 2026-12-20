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

  const steps = [10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];

  // Past 1.5 times the 90th percentile, a site sits on the right edge as an arrow
  function scale(sites: Engagement[]) {
    const lengths = sites.map((site) => site.duration).sort((a, b) => a - b);
    const longest = lengths.at(-1) ?? 0;
    const cap = Math.min(longest, (lengths[Math.floor((lengths.length - 1) * 0.9)] ?? 0) * 1.5);
    const interval = steps.find((step) => step * 5 >= cap) ?? steps.at(-1)!;
    return { interval, max: Math.max(interval, Math.ceil(cap / interval) * interval) };
  }

  function option(sites: Engagement[], colours: Map<number, number>, token: Token) {
    const most = Math.max(1, ...sites.map((site) => site.visits));
    const { interval, max } = scale(sites);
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
        max,
        interval,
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
            value: [Math.min(site.duration, max), site.bounceRate],
            site,
            ...(site.duration > max && { symbol: 'triangle', symbolRotate: -90 }),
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
